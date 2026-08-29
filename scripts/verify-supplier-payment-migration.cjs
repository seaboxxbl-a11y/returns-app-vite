/**
 * Post-migration verification (emulator or production with --allow-production).
 */

const fs = require("fs");
const path = require("path");
const {
  PRODUCTION_PROJECT_ID,
  assertProductionProject,
  assertNoEmulatorEnv,
} = require("./lib/supplierPaymentProductionPreflight.cjs");
const { listCollectionAsData } = require("./lib/supplierPaymentProductionFirestore.cjs");

const ROOT = path.resolve(__dirname, "..");
const REPORT_PATH = path.join(ROOT, "supplier-payment-migration-verification.json");

function parseArgs(argv) {
  return { allowProduction: argv.includes("--allow-production") };
}

function assertEmulatorOnly(allowProduction) {
  if (allowProduction) {
    assertNoEmulatorEnv();
    assertProductionProject(PRODUCTION_PROJECT_ID);
    return;
  }
  const host = process.env.FIRESTORE_EMULATOR_HOST || "";
  if (!host.startsWith("127.0.0.1") && !host.startsWith("localhost")) {
    throw new Error(`REFUSED: Not targeting emulator. FIRESTORE_EMULATOR_HOST=${host || "(unset)"}`);
  }
}

function roundMoney(v) {
  return Math.round(Number(v) * 100) / 100;
}

function sumByCurrency(items, amountKey = "amount", currencyKey = "currency") {
  const totals = {};
  for (const item of items) {
    const cur = item[currencyKey] || "?";
    const amt = roundMoney(Number(item[amountKey] || 0));
    if (!totals[cur]) totals[cur] = { count: 0, total: 0 };
    totals[cur].count += 1;
    totals[cur].total = roundMoney(totals[cur].total + amt);
  }
  return totals;
}

async function main() {
  const args = parseArgs(process.argv);
  assertEmulatorOnly(args.allowProduction);

  let suppliers;
  let invoices;
  let payments;
  let allocations;
  let adjustments;

  if (args.allowProduction) {
    const projectId = PRODUCTION_PROJECT_ID;
    [suppliers, invoices, payments, allocations, adjustments] = await Promise.all([
      listCollectionAsData(projectId, "sp_suppliers"),
      listCollectionAsData(projectId, "sp_invoices"),
      listCollectionAsData(projectId, "sp_payments"),
      listCollectionAsData(projectId, "sp_allocations"),
      listCollectionAsData(projectId, "sp_adjustments"),
    ]);
  } else {
    process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
    process.env.GCLOUD_PROJECT ??= "seaboxx-returns";

    const { initializeApp, getApps } = await import("firebase-admin/app");
    const { getFirestore } = await import("firebase-admin/firestore");

    if (!getApps().length) {
      initializeApp({ projectId: process.env.GCLOUD_PROJECT });
    }
    const db = getFirestore();

    const [suppliersSnap, invoicesSnap, paymentsSnap, allocationsSnap, adjustmentsSnap] =
      await Promise.all([
        db.collection("sp_suppliers").get(),
        db.collection("sp_invoices").get(),
        db.collection("sp_payments").get(),
        db.collection("sp_allocations").get(),
        db.collection("sp_adjustments").get(),
      ]);

    suppliers = suppliersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    invoices = invoicesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    payments = paymentsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    allocations = allocationsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    adjustments = adjustmentsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  const invoiceById = new Map(invoices.map((i) => [i.id, i]));
  const paymentById = new Map(payments.map((p) => [p.id, p]));
  const supplierById = new Map(suppliers.map((s) => [s.id, s]));

  const testSuppliers = suppliers.filter(
    (s) =>
      /^TEST\s/i.test(s.name || "") ||
      /^TEST SUPPLIER/i.test(s.name || "") ||
      String(s.createdBy || "") === "emulator-seed" ||
      String(s.id || "").startsWith("test-")
  );

  const allocatedByInvoice = new Map();
  const allocationIssues = [];

  for (const alloc of allocations) {
    const inv = invoiceById.get(alloc.invoiceId);
    const pay = paymentById.get(alloc.paymentId);
    const sup = supplierById.get(alloc.supplierId);

    if (!inv || !pay) {
      allocationIssues.push({
        allocationId: alloc.id,
        issue: "Missing invoice or payment reference",
      });
      continue;
    }

    if (alloc.supplierId !== inv.supplierId || alloc.supplierId !== pay.supplierId) {
      allocationIssues.push({
        allocationId: alloc.id,
        issue: "Allocation crosses suppliers",
        allocationSupplier: alloc.supplierId,
        invoiceSupplier: inv.supplierId,
        paymentSupplier: pay.supplierId,
      });
    }

    if (alloc.currency !== inv.currency || alloc.currency !== pay.currency) {
      allocationIssues.push({
        allocationId: alloc.id,
        issue: "Allocation crosses currency",
        allocationCurrency: alloc.currency,
        invoiceCurrency: inv.currency,
        paymentCurrency: pay.currency,
      });
    }

    allocatedByInvoice.set(
      inv.id,
      roundMoney((allocatedByInvoice.get(inv.id) || 0) + Number(alloc.amount || 0))
    );
  }

  for (const [invoiceId, allocated] of allocatedByInvoice.entries()) {
    const inv = invoiceById.get(invoiceId);
    if (inv && allocated > roundMoney(Number(inv.amount || 0)) + 0.001) {
      allocationIssues.push({
        allocationId: null,
        invoiceId,
        issue: "Invoice over-allocated",
        invoiceAmount: inv.amount,
        allocatedTotal: allocated,
      });
    }
  }

  const invoicePaymentStatus = invoices.map((inv) => {
    const allocated = allocatedByInvoice.get(inv.id) || 0;
    const amount = roundMoney(Number(inv.amount || 0));
    let status = "open";
    if (allocated <= 0) status = "open";
    else if (allocated >= amount - 0.001) status = "paid";
    else status = "partial";
    return { ...inv, allocated, status };
  });

  const openCount = invoicePaymentStatus.filter((i) => i.status === "open").length;
  const paidCount = invoicePaymentStatus.filter((i) => i.status === "paid").length;
  const partialCount = invoicePaymentStatus.filter((i) => i.status === "partial").length;

  const totalAllocatedOnPayments = roundMoney(
    payments.reduce((s, p) => s + Number(p.allocatedAmount || 0), 0)
  );
  const totalUnallocatedOnPayments = roundMoney(
    payments.reduce((s, p) => s + Number(p.amount || 0) - Number(p.allocatedAmount || 0), 0)
  );

  const creditNotes = adjustments.filter((a) => a.type === "credit_note");
  const gifts = adjustments.filter((a) => a.type === "gift");

  const findInvoice = (supplierName, invoiceNumber) =>
    invoices.find(
      (i) =>
        String(i.supplierName).toUpperCase() === supplierName.toUpperCase() &&
        String(i.invoiceNumber).trim() === invoiceNumber
    );

  const findPayment = (predicate) => payments.find(predicate);

  const rockAdvance = payments.find(
    (p) =>
      String(p.supplierName).toUpperCase() === "ROCK TRADING" &&
      String(p.paymentReference || "").toUpperCase() === "ACOMPTE"
  );

  const specialCases = {
    lasserreUnpaid: (() => {
      const inv = findInvoice("LASSERRE & Papillon", "202419760");
      const allocated = inv ? allocatedByInvoice.get(inv.id) || 0 : null;
      return {
        found: !!inv,
        amount: inv?.amount,
        currency: inv?.currency,
        allocated,
        status: inv ? (allocated > 0 ? "partial/paid" : "open/unpaid") : "missing",
        pass:
          !!inv &&
          roundMoney(Number(inv.amount)) === 5140.86 &&
          inv.currency === "EUR" &&
          (allocatedByInvoice.get(inv.id) || 0) === 0,
      };
    })(),
    mhcsUnpaid: (() => {
      const inv = findInvoice("MHCS", "560897655");
      const allocated = inv ? allocatedByInvoice.get(inv.id) || 0 : null;
      return {
        found: !!inv,
        amount: inv?.amount,
        currency: inv?.currency,
        allocated,
        pass:
          !!inv &&
          roundMoney(Number(inv.amount)) === 18342 &&
          inv.currency === "EUR" &&
          (allocatedByInvoice.get(inv.id) || 0) === 0,
      };
    })(),
    bexportExcluded: {
      invoiceFound: !!findInvoice("BEXPORT", "36425"),
      paymentFound: !!payments.find(
        (p) => p.supplierName === "BEXPORT" && String(p.paymentReference) === "36425"
      ),
      pass: !findInvoice("BEXPORT", "36425") && !payments.find(
        (p) => p.supplierName === "BEXPORT" && String(p.paymentReference) === "36425"
      ),
    },
    taittingerZeroCreditExcluded: {
      adjustmentFound: !!adjustments.find(
        (a) =>
          a.supplierName === "TAITTINGER" &&
          String(a.referenceNumber || "").includes("REFUND 2025")
      ),
      pass: !adjustments.find(
        (a) =>
          a.supplierName === "TAITTINGER" &&
          String(a.referenceNumber || "").includes("REFUND 2025")
      ),
    },
    trumanExcluded: {
      row183PaymentFound: !!payments.find((p) => Number(p._legacyExcelRow) === 183),
      row184PaymentFound: !!payments.find((p) => Number(p._legacyExcelRow) === 184),
      pass: !payments.find((p) => Number(p._legacyExcelRow) === 183),
    },
    robertMondaviSplit: (() => {
      const inv = findInvoice("Robert Mondavi", "61563");
      const pay = payments.find(
        (p) =>
          p.supplierName === "Robert Mondavi" &&
          String(p.paymentReference) === "61563" &&
          Number(p._legacyExcelRow) === 324
      );
      const alloc = allocations.find((a) => a.paymentId === pay?.id);
      return {
        invoice: inv
          ? { amount: inv.amount, currency: inv.currency, allocated: allocatedByInvoice.get(inv.id) || 0 }
          : null,
        payment: pay
          ? {
              amount: pay.amount,
              currency: pay.currency,
              allocatedAmount: pay.allocatedAmount,
            }
          : null,
        allocationExists: !!alloc,
        pass:
          !!inv &&
          inv.currency === "USD" &&
          roundMoney(Number(inv.amount)) === 5085 &&
          !!pay &&
          pay.currency === "EUR" &&
          roundMoney(Number(pay.amount)) === 2568 &&
          roundMoney(Number(pay.allocatedAmount || 0)) === 0 &&
          !alloc,
      };
    })(),
    rockTradingAcompte: {
      found: !!rockAdvance,
      supplierName: rockAdvance?.supplierName,
      reference: rockAdvance?.paymentReference,
      amount: rockAdvance?.amount,
      currency: rockAdvance?.currency,
      allocatedAmount: rockAdvance?.allocatedAmount,
      pass:
        !!rockAdvance &&
        rockAdvance.supplierName === "ROCK TRADING" &&
        String(rockAdvance.paymentReference).toUpperCase() === "ACOMPTE" &&
        roundMoney(Number(rockAdvance.amount)) === 3000 &&
        rockAdvance.currency === "EUR" &&
        roundMoney(Number(rockAdvance.allocatedAmount || 0)) === 0,
    },
  };

  const duplicateLegacyRows = {
    payments: findDuplicateLegacyRows(payments),
    invoices: findDuplicateLegacyRows(invoices),
    adjustments: findDuplicateLegacyRows(adjustments),
  };

  const report = {
    generatedAt: new Date().toISOString(),
    target: {
      project: args.allowProduction ? PRODUCTION_PROJECT_ID : process.env.GCLOUD_PROJECT,
      firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST || null,
      authEmulatorHost: process.env.FIREBASE_AUTH_EMULATOR_HOST || null,
      productionEnabled: args.allowProduction,
    },
    suppliers: {
      count: suppliers.length,
      testSuppliersRemaining: testSuppliers.map((s) => s.name),
      pass: testSuppliers.length === 0,
    },
    invoices: {
      count: invoices.length,
      byCurrency: sumByCurrency(invoices),
      openCount,
      paidCount,
      partialCount,
    },
    payments: {
      count: payments.length,
      byCurrency: sumByCurrency(payments),
      totalAllocatedAmount: totalAllocatedOnPayments,
      totalUnallocatedAmount: totalUnallocatedOnPayments,
      rockTradingAcompte: rockAdvance
        ? {
            id: rockAdvance.id,
            amount: rockAdvance.amount,
            currency: rockAdvance.currency,
            allocatedAmount: rockAdvance.allocatedAmount,
            reference: rockAdvance.paymentReference,
          }
        : null,
    },
    adjustments: {
      creditNotes: {
        count: creditNotes.length,
        byCurrency: sumByCurrency(creditNotes),
      },
      gifts: {
        count: gifts.length,
        byCurrency: sumByCurrency(gifts),
      },
    },
    allocations: {
      count: allocations.length,
      crossSupplierIssues: allocationIssues.filter((i) => i.issue === "Allocation crosses suppliers"),
      crossCurrencyIssues: allocationIssues.filter((i) => i.issue === "Allocation crosses currency"),
      overAllocatedIssues: allocationIssues.filter((i) => i.issue === "Invoice over-allocated"),
      pass: allocationIssues.length === 0,
    },
    specialCases,
    duplicateLegacyRows,
    allChecksPass:
      testSuppliers.length === 0 &&
      allocationIssues.length === 0 &&
      Object.values(specialCases).every((c) => c.pass),
  };

  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), "utf8");

  console.log("==================================================");
  console.log(`MIGRATION VERIFICATION — ${args.allowProduction ? "PRODUCTION" : "EMULATOR"}`);
  console.log("==================================================");
  console.log(`Project: ${report.target.project}`);
  console.log(`Production enabled: ${args.allowProduction ? "YES" : "NO"}`);
  console.log("");
  console.log(`Suppliers: ${report.suppliers.count} (TEST remaining: ${testSuppliers.length})`);
  console.log(`Invoices: ${report.invoices.count} | open ${openCount} paid ${paidCount} partial ${partialCount}`);
  console.log(`  EUR total: ${report.invoices.byCurrency.EUR?.total ?? 0}`);
  console.log(`  USD total: ${report.invoices.byCurrency.USD?.total ?? 0}`);
  console.log(`Payments: ${report.payments.count}`);
  console.log(`  EUR total: ${report.payments.byCurrency.EUR?.total ?? 0}`);
  console.log(`  USD total: ${report.payments.byCurrency.USD?.total ?? 0}`);
  console.log(`  Allocated: ${totalAllocatedOnPayments} | Unallocated: ${totalUnallocatedOnPayments}`);
  console.log(`Credit notes: ${creditNotes.length} | Gifts: ${gifts.length}`);
  console.log(`Allocations: ${allocations.length} | Issues: ${allocationIssues.length}`);
  console.log("");
  console.log("Special cases:");
  for (const [key, val] of Object.entries(specialCases)) {
    console.log(`  ${key}: ${val.pass ? "PASS" : "FAIL"}`);
  }
  console.log("");
  console.log(`Overall: ${report.allChecksPass ? "ALL CHECKS PASS" : "SOME CHECKS FAILED"}`);
  console.log(`Report: ${REPORT_PATH}`);
}

function findDuplicateLegacyRows(docs) {
  const byRow = new Map();
  for (const doc of docs) {
    const row = doc._legacyExcelRow;
    if (row == null) continue;
    if (!byRow.has(row)) byRow.set(row, []);
    byRow.get(row).push(doc.id);
  }
  return [...byRow.entries()]
    .filter(([, ids]) => ids.length > 1)
    .map(([row, ids]) => ({ legacyExcelRow: row, documentIds: ids }));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
