/**
 * Legacy supplier payment Excel migration (dry-run / execute).
 *
 * Usage:
 *   npm run migrate:supplier-payments:dry-run
 *   node scripts/migrate-legacy-supplier-payments.cjs --execute --file "path/to/file.xlsx"
 *   node scripts/migrate-legacy-supplier-payments.cjs --execute --allow-production --yes
 *   node scripts/migrate-legacy-supplier-payments.cjs --execute --allow-production --resume-production --yes
 *
 * SAFETY: --execute requires FIRESTORE_EMULATOR_HOST (local emulator) unless --allow-production.
 *         --resume-production allows continuing a partial production migration (idempotent skips).
 */

const fs = require("fs");
const path = require("path");
const readline = require("readline");
const XLSX = require("xlsx");
const {
  parseLegacySupplierPaymentSheet,
  buildMigrationPlan,
  supplierDocId,
} = require("./lib/supplierPaymentLegacyImport.cjs");

const {
  PRODUCTION_PROJECT_ID,
  assertProductionProject,
  assertNoEmulatorEnv,
  initProductionAccessClient,
  deleteTempServiceAccountKey,
} = require("./lib/supplierPaymentProductionPreflight.cjs");
const { countSupplierPaymentCollectionsRest } = require("./lib/supplierPaymentProductionReadOnly.cjs");
const { createDocumentIfNotExists } = require("./lib/supplierPaymentProductionFirestore.cjs");

const ROOT = path.resolve(__dirname, "..");
const ACTOR = "legacy-excel-migration";
const DEFAULT_FILE = path.join(
  process.env.USERPROFILE || process.env.HOME || "",
  "Downloads",
  "Seaboxx_Suivi_Paiements_Fournisseurs JUL 2026.xlsx"
);

const SP_COLLECTIONS = [
  "sp_suppliers",
  "sp_invoices",
  "sp_payments",
  "sp_allocations",
  "sp_adjustments",
  "sp_documents",
];

const VERIFIED_MIGRATION_TOTALS = {
  suppliers: 60,
  invoices: 355,
  payments: 332,
  paymentRecordsIncludingAdvances: 333,
  supplierAdvances: 1,
  creditNotes: 4,
  gifts: 4,
  allocations: 325,
  needsReview: 1,
  skipped: 12,
};

const SERVER_TS = "__SERVER_TIMESTAMP__";

function migrationTotalsMatchVerified(plan) {
  const t = plan.totals;
  const totalPayments = (t.payments || 0) + (t.supplierAdvances || 0);
  return (
    t.suppliers === VERIFIED_MIGRATION_TOTALS.suppliers &&
    t.invoices === VERIFIED_MIGRATION_TOTALS.invoices &&
    t.payments === VERIFIED_MIGRATION_TOTALS.payments &&
    totalPayments === VERIFIED_MIGRATION_TOTALS.paymentRecordsIncludingAdvances &&
    t.supplierAdvances === VERIFIED_MIGRATION_TOTALS.supplierAdvances &&
    t.creditNotes === VERIFIED_MIGRATION_TOTALS.creditNotes &&
    t.gifts === VERIFIED_MIGRATION_TOTALS.gifts &&
    t.allocations === VERIFIED_MIGRATION_TOTALS.allocations
  );
}

function parseArgs(argv) {
  const args = {
    dryRun: true,
    execute: false,
    allowProduction: false,
    resumeProduction: false,
    yes: false,
    file: DEFAULT_FILE,
    reportPath: path.join(ROOT, "supplier-payment-migration-report.json"),
  };

  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--execute") {
      args.execute = true;
      args.dryRun = false;
    } else if (arg === "--dry-run") {
      args.dryRun = true;
      args.execute = false;
    } else if (arg === "--allow-production") {
      args.allowProduction = true;
    } else if (arg === "--resume-production") {
      args.resumeProduction = true;
    } else if (arg === "--yes") {
      args.yes = true;
    } else if (arg === "--file" && argv[i + 1]) {
      args.file = path.resolve(argv[++i]);
    } else if (arg === "--report" && argv[i + 1]) {
      args.reportPath = path.resolve(argv[++i]);
    }
  }

  return args;
}

const IGNORED_LEGACY_SHEETS = new Set(["IMPORT LOAN"]);

/** First worksheet with supplier payment data; never use IMPORT LOAN. */
function resolveLegacySupplierPaymentSheetName(workbook) {
  const names = workbook.SheetNames || [];
  if (names.includes("Suivi Paiements")) {
    return "Suivi Paiements";
  }
  const firstDataSheet = names.find((name) => !IGNORED_LEGACY_SHEETS.has(name));
  if (!firstDataSheet) {
    throw new Error(
      `No usable supplier payment worksheet found. Sheets: ${names.join(", ")}`
    );
  }
  return firstDataSheet;
}

function formatProductionCountGap(current, expected) {
  return `${current}/${expected}${current === expected ? " OK" : " INCOMPLETE"}`;
}

function assertProductionResumeSafety(args, preCounts) {
  if (!args.allowProduction) return;

  const hasExisting = Object.values(preCounts).some((n) => n > 0);
  if (!hasExisting) return;

  if (!args.resumeProduction) {
    console.error("REFUSED: Production already contains Supplier Payment data.");
    console.error("Current counts:", preCounts);
    console.error(
      "Use --resume-production with --allow-production to continue an interrupted migration (idempotent, no deletes)."
    );
    process.exit(1);
  }

  const allComplete =
    preCounts.sp_suppliers >= VERIFIED_MIGRATION_TOTALS.suppliers &&
    preCounts.sp_invoices >= VERIFIED_MIGRATION_TOTALS.invoices &&
    preCounts.sp_payments >= VERIFIED_MIGRATION_TOTALS.paymentRecordsIncludingAdvances &&
    preCounts.sp_adjustments >=
      VERIFIED_MIGRATION_TOTALS.creditNotes + VERIFIED_MIGRATION_TOTALS.gifts &&
    preCounts.sp_allocations >= VERIFIED_MIGRATION_TOTALS.allocations;

  if (allComplete) {
    console.log("Production migration already complete:", preCounts);
    console.log("Resume will skip all existing records (no duplicates).");
  } else {
    console.log("RESUME MODE — continuing partial production migration");
    console.log(
      `  suppliers:   ${formatProductionCountGap(preCounts.sp_suppliers, VERIFIED_MIGRATION_TOTALS.suppliers)}`
    );
    console.log(
      `  invoices:    ${formatProductionCountGap(preCounts.sp_invoices, VERIFIED_MIGRATION_TOTALS.invoices)}`
    );
    console.log(
      `  payments:    ${formatProductionCountGap(preCounts.sp_payments, VERIFIED_MIGRATION_TOTALS.paymentRecordsIncludingAdvances)}`
    );
    console.log(
      `  adjustments: ${formatProductionCountGap(preCounts.sp_adjustments, VERIFIED_MIGRATION_TOTALS.creditNotes + VERIFIED_MIGRATION_TOTALS.gifts)}`
    );
    console.log(
      `  allocations: ${formatProductionCountGap(preCounts.sp_allocations, VERIFIED_MIGRATION_TOTALS.allocations)}`
    );
  }
}

function isEmulatorTarget() {
  const host = process.env.FIRESTORE_EMULATOR_HOST || "";
  return (
    host.startsWith("127.0.0.1") ||
    host.startsWith("localhost") ||
    host.toLowerCase().startsWith("127.0.0.1") ||
    host.toLowerCase().startsWith("localhost")
  );
}

function assertExecuteSafety(allowProduction) {
  if (allowProduction) {
    assertNoEmulatorEnv();
    assertProductionProject(PRODUCTION_PROJECT_ID);
    console.warn("WARNING: --allow-production set. Writes target production Firestore.");
    return;
  }
  const host = process.env.FIRESTORE_EMULATOR_HOST || "";
  if (!host) {
    throw new Error(
      "REFUSED: --execute requires FIRESTORE_EMULATOR_HOST (local emulator).\n" +
        "Start emulators and export the variable, or pass --allow-production explicitly."
    );
  }
  const normalized = host.toLowerCase();
  if (!normalized.startsWith("127.0.0.1") && !normalized.startsWith("localhost")) {
    throw new Error(`REFUSED: FIRESTORE_EMULATOR_HOST="${host}" is not localhost.`);
  }
}

function formatCurrencyTotals(byCurrency) {
  return Object.entries(byCurrency || {})
    .map(([cur, v]) => `${cur} ${v.total.toLocaleString("en-US", { minimumFractionDigits: 2 })} (${v.count})`)
    .join(", ");
}

function printDryRunReport(plan) {
  console.log("==================================================");
  console.log("LEGACY SUPPLIER PAYMENT MIGRATION — DRY RUN");
  console.log("==================================================");
  console.log("");
  console.log("SUPPLIERS");
  console.log(`  Unique suppliers to create: ${plan.totals.suppliers}`);
  console.log(`  Merged supplier variants: ${plan.suppliers.merged.length}`);
  console.log(`  Ambiguous supplier names: ${plan.suppliers.ambiguous.length}`);
  console.log(`  Test suppliers excluded: ${plan.suppliers.testSuppliersExcluded ? "YES" : "NO"}`);
  console.log("");
  console.log("INVOICES");
  console.log(`  Total invoices: ${plan.invoices.count}`);
  console.log(`    From open rows (N.Payer): ${plan.invoices.fromOpenRows}`);
  console.log(`    Derived from paid rows: ${plan.invoices.derivedFromPayments}`);
  console.log(`  Totals by currency: ${formatCurrencyTotals(plan.invoices.byCurrency) || "(none)"}`);
  console.log("");
  console.log("PAYMENTS");
  console.log(`  Payments: ${plan.payments.count}`);
  console.log(`  Supplier advances: ${plan.payments.advanceCount}`);
  console.log(`  Totals by currency: ${formatCurrencyTotals(plan.payments.byCurrency) || "(none)"}`);
  console.log(`  Allocated payments: ${plan.payments.allocatedCount}`);
  console.log(`  Unallocated payments: ${plan.payments.unallocatedCount}`);
  console.log("");
  console.log("CREDIT NOTES");
  console.log(`  Count: ${plan.creditNotes.count}`);
  console.log(`  Totals by currency: ${formatCurrencyTotals(plan.creditNotes.byCurrency) || "(none)"}`);
  console.log("");
  console.log("GIFTS");
  console.log(`  Count: ${plan.gifts.count}`);
  console.log(`  Totals by currency: ${formatCurrencyTotals(plan.gifts.byCurrency) || "(none)"}`);
  console.log("");
  console.log("ALLOCATIONS");
  console.log(`  Count: ${plan.allocations.count}`);
  console.log("");
  if (plan.importedWithoutAllocation?.length > 0) {
    console.log("IMPORTED WITHOUT ALLOCATION");
    for (const row of plan.importedWithoutAllocation) {
      console.log(
        `  Row ${row.excelRow}: ${row.supplier} | ${row.paymentReference} | ${row.paymentCurrency} ${row.paymentAmount} → invoice ${row.invoiceCurrency || "?"} ${row.invoiceAmount || "?"} | ${row.reason}`
      );
    }
    console.log("");
  }
  console.log(`AMBIGUOUS / NEEDS REVIEW: ${plan.needsReview.length}`);
  for (const row of plan.needsReview.slice(0, 20)) {
    console.log(
      `  Row ${row.excelRow}: ${row.supplier} | ${row.reference || "—"} | ${row.amount} | ${row.classification} | ${row.reason}`
    );
  }
  if (plan.needsReview.length > 20) {
    console.log(`  … and ${plan.needsReview.length - 20} more (see report JSON)`);
  }
  console.log("");
  console.log(`DUPLICATES: ${plan.duplicates.length}`);
  for (const dup of plan.duplicates.slice(0, 10)) {
    console.log(
      `  Row ${dup.excelRow} duplicates row ${dup.duplicateOfExcelRow} → ${dup.handling}`
    );
  }
  console.log("");
  console.log("Summary totals:");
  console.log(`  Rows parsed: ${plan.totals.rowsParsed}`);
  console.log(`  Skipped: ${plan.totals.skipped}`);
  console.log(`  Supplier advances: ${plan.totals.supplierAdvances}`);
  console.log(`  Credit notes: ${plan.totals.creditNotes}`);
  console.log(`  Gifts: ${plan.totals.gifts}`);
  console.log(`  Payments: ${plan.totals.payments}`);
  console.log(`  Invoices (open rows only in legacy counter): ${plan.totals.invoicesFromOpenRows}`);
  console.log(`  Total invoices in plan: ${plan.totals.invoices}`);
  console.log("");
}

function printTargetBanner(plan, args) {
  const projectId = process.env.GCLOUD_PROJECT || "seaboxx-returns";
  const target = isEmulatorTarget() ? "Firebase Emulator" : "PRODUCTION";
  console.log("");
  console.log("==================================================");
  console.log("TARGET");
  console.log("==================================================");
  console.log(`  Firebase project: ${projectId}`);
  console.log(`  Environment: ${target}`);
  console.log(`  FIRESTORE_EMULATOR_HOST: ${process.env.FIRESTORE_EMULATOR_HOST || "(not set)"}`);
  console.log(`  Suppliers: ${plan.totals.suppliers}`);
  console.log(`  Invoices: ${plan.totals.invoices}`);
  console.log(`  Payments: ${plan.totals.payments}`);
  console.log(`  Credit notes: ${plan.totals.creditNotes}`);
  console.log(`  Gifts: ${plan.totals.gifts}`);
  console.log(`  Supplier advances: ${plan.totals.supplierAdvances}`);
  console.log(`  Allocations: ${plan.totals.allocations}`);
  console.log(`  Needs review (skipped on write): ${plan.totals.needsReview}`);
  console.log(`  Allow production: ${args.allowProduction ? "YES" : "NO"}`);
  console.log(`  Resume production: ${args.resumeProduction ? "YES" : "NO"}`);
  console.log("==================================================");
  console.log("");
}

async function askConfirmation() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await new Promise((resolve) => {
    rl.question('Type "MIGRATE" to confirm writes: ', resolve);
  });
  rl.close();
  return answer.trim() === "MIGRATE";
}

async function clearEmulatorTestData(db) {
  const testSupplierIds = new Set();
  const deleted = { suppliers: 0, invoices: 0, payments: 0, allocations: 0, adjustments: 0, documents: 0 };

  const supplierSnap = await db.collection("sp_suppliers").get();
  for (const doc of supplierSnap.docs) {
    const data = doc.data();
    const name = typeof data.name === "string" ? data.name : "";
    if (
      doc.id.startsWith("test-") ||
      data.createdBy === "emulator-seed" ||
      /^TEST\s/i.test(name) ||
      /^TEST SUPPLIER/i.test(name)
    ) {
      testSupplierIds.add(doc.id);
      await doc.ref.delete();
      deleted.suppliers += 1;
    }
  }

  const deleteFromCollection = async (colName, key) => {
    const snap = await db.collection(colName).get();
    for (const doc of snap.docs) {
      const data = doc.data();
      if (
        doc.id.startsWith("test-") ||
        data.createdBy === "emulator-seed" ||
        (data.supplierId && testSupplierIds.has(data.supplierId))
      ) {
        await doc.ref.delete();
        deleted[key] += 1;
      }
    }
  };

  await deleteFromCollection("sp_invoices", "invoices");
  await deleteFromCollection("sp_payments", "payments");
  await deleteFromCollection("sp_allocations", "allocations");
  await deleteFromCollection("sp_adjustments", "adjustments");
  await deleteFromCollection("sp_documents", "documents");

  return deleted;
}

async function writeMigrationPlan(plan) {
  const { initializeApp, getApps } = await import("firebase-admin/app");
  const { getFirestore, FieldValue } = await import("firebase-admin/firestore");

  if (!getApps().length) {
    initializeApp({ projectId: process.env.GCLOUD_PROJECT || "seaboxx-returns" });
  }
  const db = getFirestore();
  const stats = {
    suppliers: { created: 0, skipped: 0 },
    invoices: { created: 0, skipped: 0 },
    payments: { created: 0, skipped: 0 },
    advances: { created: 0, skipped: 0 },
    adjustments: { created: 0, skipped: 0 },
    allocations: { created: 0, skipped: 0 },
  };

  const cleared = await clearEmulatorTestData(db);
  console.log("Cleared emulator test data:", cleared);

  for (const supplier of plan.entities.suppliers) {
    const ref = db.collection("sp_suppliers").doc(supplier.supplierId);
    const snap = await ref.get();
    if (snap.exists) {
      stats.suppliers.skipped += 1;
      continue;
    }
    await ref.set({
      name: supplier.name,
      code: null,
      country: null,
      defaultCurrency: "EUR",
      defaultCreditDays: null,
      contactName: null,
      email: null,
      phone: null,
      notes: "Created by legacy Excel migration",
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: ACTOR,
      updatedBy: ACTOR,
      _legacyMigration: true,
    });
    stats.suppliers.created += 1;
  }

  for (const invoice of plan.entities.invoices) {
    const ref = db.collection("sp_invoices").doc(invoice.invoiceId);
    const snap = await ref.get();
    if (snap.exists) {
      stats.invoices.skipped += 1;
      continue;
    }
    const invoiceDate = invoice.invoiceDate || invoice.dueDate || "2026-07-01";
    await ref.set({
      supplierId: invoice.supplierId,
      supplierName: invoice.supplierName,
      invoiceNumber: invoice.invoiceNumber,
      purchaseOrderNumber: invoice.purchaseOrder,
      invoiceDate,
      amount: invoice.amount,
      currency: invoice.currency,
      creditDays: invoice.creditDays,
      calculationStartDate: invoiceDate,
      calculatedDueDate: invoice.dueDate,
      dueDate: invoice.dueDate,
      urgency: 1,
      notes: invoice.notes,
      documentFilePath: null,
      documentFileUrl: null,
      status: "open",
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: ACTOR,
      updatedBy: ACTOR,
      _legacyExcelRow: invoice.excelRow,
      _legacySourceRows: invoice.sourceRows,
      _legacySourceKind: invoice.sourceKind,
    });
    stats.invoices.created += 1;
  }

  for (const payment of plan.entities.payments) {
    const ref = db.collection("sp_payments").doc(payment.paymentId);
    const snap = await ref.get();
    if (snap.exists) {
      stats.payments.skipped += 1;
      continue;
    }
    await ref.set({
      supplierId: supplierDocId(payment.supplierName),
      supplierName: payment.supplierName,
      paymentDate: payment.paymentDate || "2026-07-01",
      amount: payment.amount,
      currency: payment.currency,
      paidVia: payment.paidVia,
      paymentReference: payment.paymentReference,
      notes: payment.notes || null,
      paymentProofFilePath: null,
      paymentProofFileUrl: null,
      allocatedAmount: payment.allocatedAmount || 0,
      status: "active",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: ACTOR,
      updatedBy: ACTOR,
      _legacyExcelRow: payment.excelRow,
      _legacyAllocationStatus: payment.allocationStatus,
    });
    stats.payments.created += 1;
  }

  for (const advance of plan.entities.advances) {
    const ref = db.collection("sp_payments").doc(advance.paymentId);
    const snap = await ref.get();
    if (snap.exists) {
      stats.advances.skipped += 1;
      continue;
    }
    await ref.set({
      supplierId: supplierDocId(advance.supplierName),
      supplierName: advance.supplierName,
      paymentDate: advance.paymentDate || "2026-07-01",
      amount: advance.amount,
      currency: advance.currency,
      paidVia: advance.paidVia,
      paymentReference: advance.paymentReference,
      notes: advance.notes,
      paymentProofFilePath: null,
      paymentProofFileUrl: null,
      allocatedAmount: 0,
      status: "active",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: ACTOR,
      updatedBy: ACTOR,
      _legacyExcelRow: advance.excelRow,
      _legacyExcelStatus: advance.legacyStatusPreserved,
      _legacyIsAdvance: true,
    });
    stats.advances.created += 1;
  }

  for (const row of [...plan.entities.creditNotes, ...plan.entities.gifts]) {
    const ref = db.collection("sp_adjustments").doc(row.adjustmentId);
    const snap = await ref.get();
    if (snap.exists) {
      stats.adjustments.skipped += 1;
      continue;
    }
    const adjustmentType = row.kind === "gift" ? "gift" : "credit_note";
    await ref.set({
      supplierId: supplierDocId(row.supplierName),
      supplierName: row.supplierName,
      type: adjustmentType,
      referenceNumber: row.referenceNumber,
      date: row.date || "2026-07-01",
      amount: row.amount,
      currency: row.currency,
      notes: row.notes,
      documentFilePath: null,
      documentFileUrl: null,
      isActive: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: ACTOR,
      updatedBy: ACTOR,
      _legacyExcelRow: row.excelRow,
      _legacyStatus: row.legacyStatusPreserved,
    });
    stats.adjustments.created += 1;
  }

  for (const alloc of plan.entities.allocations) {
    const ref = db.collection("sp_allocations").doc(alloc.allocationId);
    const snap = await ref.get();
    if (snap.exists) {
      stats.allocations.skipped += 1;
      continue;
    }
    await ref.set({
      paymentId: alloc.paymentId,
      supplierId: alloc.supplierId,
      invoiceId: alloc.invoiceId,
      amount: alloc.amount,
      currency: alloc.currency,
      status: "active",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: ACTOR,
      updatedBy: ACTOR,
      _legacyExcelRow: alloc.excelRow,
    });
    stats.allocations.created += 1;
  }

  return { stats, cleared };
}

async function writeMigrationPlanProduction(plan, projectId = PRODUCTION_PROJECT_ID) {
  const stats = {
    suppliers: { created: 0, skipped: 0 },
    invoices: { created: 0, skipped: 0 },
    payments: { created: 0, skipped: 0 },
    advances: { created: 0, skipped: 0 },
    adjustments: { created: 0, skipped: 0 },
    allocations: { created: 0, skipped: 0 },
  };

  let writeCount = 0;
  const logProgress = (label) => {
    writeCount += 1;
    if (writeCount % 50 === 0) {
      console.log(`  … ${label} (${writeCount} writes processed)`);
    }
  };

  const write = async (collection, docId, data, bucket, label = bucket) => {
    const result = await createDocumentIfNotExists(projectId, collection, docId, data);
    if (result.skipped) stats[bucket].skipped += 1;
    else stats[bucket].created += 1;
    logProgress(label);
  };

  for (const supplier of plan.entities.suppliers) {
    await write(
      "sp_suppliers",
      supplier.supplierId,
      {
        name: supplier.name,
        code: null,
        country: null,
        defaultCurrency: "EUR",
        defaultCreditDays: null,
        contactName: null,
        email: null,
        phone: null,
        notes: "Created by legacy Excel migration",
        isActive: true,
        createdAt: SERVER_TS,
        updatedAt: SERVER_TS,
        createdBy: ACTOR,
        updatedBy: ACTOR,
        _legacyMigration: true,
      },
      "suppliers"
    );
  }

  for (const invoice of plan.entities.invoices) {
    const invoiceDate = invoice.invoiceDate || invoice.dueDate || "2026-07-01";
    await write(
      "sp_invoices",
      invoice.invoiceId,
      {
        supplierId: invoice.supplierId,
        supplierName: invoice.supplierName,
        invoiceNumber: invoice.invoiceNumber,
        purchaseOrderNumber: invoice.purchaseOrder,
        invoiceDate,
        amount: invoice.amount,
        currency: invoice.currency,
        creditDays: invoice.creditDays,
        calculationStartDate: invoiceDate,
        calculatedDueDate: invoice.dueDate,
        dueDate: invoice.dueDate,
        urgency: 1,
        notes: invoice.notes,
        documentFilePath: null,
        documentFileUrl: null,
        status: "open",
        isActive: true,
        createdAt: SERVER_TS,
        updatedAt: SERVER_TS,
        createdBy: ACTOR,
        updatedBy: ACTOR,
        _legacyExcelRow: invoice.excelRow,
        _legacySourceRows: invoice.sourceRows,
        _legacySourceKind: invoice.sourceKind,
      },
      "invoices"
    );
  }

  for (const payment of plan.entities.payments) {
    await write(
      "sp_payments",
      payment.paymentId,
      {
        supplierId: supplierDocId(payment.supplierName),
        supplierName: payment.supplierName,
        paymentDate: payment.paymentDate || "2026-07-01",
        amount: payment.amount,
        currency: payment.currency,
        paidVia: payment.paidVia,
        paymentReference: payment.paymentReference,
        notes: payment.notes || null,
        paymentProofFilePath: null,
        paymentProofFileUrl: null,
        allocatedAmount: payment.allocatedAmount || 0,
        status: "active",
        createdAt: SERVER_TS,
        updatedAt: SERVER_TS,
        createdBy: ACTOR,
        updatedBy: ACTOR,
        _legacyExcelRow: payment.excelRow,
        _legacyAllocationStatus: payment.allocationStatus,
      },
      "payments"
    );
  }

  for (const advance of plan.entities.advances) {
    await write(
      "sp_payments",
      advance.paymentId,
      {
        supplierId: supplierDocId(advance.supplierName),
        supplierName: advance.supplierName,
        paymentDate: advance.paymentDate || "2026-07-01",
        amount: advance.amount,
        currency: advance.currency,
        paidVia: advance.paidVia,
        paymentReference: advance.paymentReference,
        notes: advance.notes,
        paymentProofFilePath: null,
        paymentProofFileUrl: null,
        allocatedAmount: 0,
        status: "active",
        createdAt: SERVER_TS,
        updatedAt: SERVER_TS,
        createdBy: ACTOR,
        updatedBy: ACTOR,
        _legacyExcelRow: advance.excelRow,
        _legacyExcelStatus: advance.legacyStatusPreserved,
        _legacyIsAdvance: true,
      },
      "advances"
    );
  }

  for (const row of [...plan.entities.creditNotes, ...plan.entities.gifts]) {
    const adjustmentType = row.kind === "gift" ? "gift" : "credit_note";
    await write(
      "sp_adjustments",
      row.adjustmentId,
      {
        supplierId: supplierDocId(row.supplierName),
        supplierName: row.supplierName,
        type: adjustmentType,
        referenceNumber: row.referenceNumber,
        date: row.date || "2026-07-01",
        amount: row.amount,
        currency: row.currency,
        notes: row.notes,
        documentFilePath: null,
        documentFileUrl: null,
        isActive: true,
        createdAt: SERVER_TS,
        updatedAt: SERVER_TS,
        createdBy: ACTOR,
        updatedBy: ACTOR,
        _legacyExcelRow: row.excelRow,
        _legacyStatus: row.legacyStatusPreserved,
      },
      "adjustments"
    );
  }

  for (const alloc of plan.entities.allocations) {
    await write(
      "sp_allocations",
      alloc.allocationId,
      {
        paymentId: alloc.paymentId,
        supplierId: alloc.supplierId,
        invoiceId: alloc.invoiceId,
        amount: alloc.amount,
        currency: alloc.currency,
        status: "active",
        createdAt: SERVER_TS,
        updatedAt: SERVER_TS,
        createdBy: ACTOR,
        updatedBy: ACTOR,
        _legacyExcelRow: alloc.excelRow,
      },
      "allocations",
      "allocations"
    );
  }

  console.log("Production write stats:", JSON.stringify(stats, null, 2));
  return { stats, cleared: null, mode: "production-rest" };
}

async function main() {
  const args = parseArgs(process.argv);

  if (!fs.existsSync(args.file)) {
    console.error(`Excel file not found: ${args.file}`);
    process.exit(1);
  }

  console.log(`Reading: ${args.file}`);
  const workbook = XLSX.readFile(args.file);
  const sheetName = resolveLegacySupplierPaymentSheetName(workbook);
  if (IGNORED_LEGACY_SHEETS.has(sheetName)) {
    console.error(`REFUSED: Selected sheet "${sheetName}" is excluded from migration.`);
    process.exit(1);
  }
  console.log(`Using worksheet: ${sheetName} (ignored: ${[...IGNORED_LEGACY_SHEETS].join(", ")})`);
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

  const parsedRows = parseLegacySupplierPaymentSheet(rows);
  const plan = buildMigrationPlan(parsedRows);
  plan.mode = args.dryRun ? "dry-run" : "execute";
  plan.sourceFile = args.file;
  plan.sheetName = sheetName;

  fs.writeFileSync(args.reportPath, JSON.stringify(plan, null, 2), "utf8");
  console.log(`Report written: ${args.reportPath}`);
  console.log("");

  printDryRunReport(plan);

  const rockAdvance = plan.entities.advances.find((row) => row.supplierName === "ROCK TRADING");
  if (rockAdvance) {
    console.log("ROCK TRADING advance check:");
    console.log(`  Supplier: ${rockAdvance.supplierName} (from "${rockAdvance.supplierRaw}")`);
    console.log(`  Payment reference: ${rockAdvance.paymentReference}`);
    console.log(`  Amount: ${rockAdvance.currency} ${rockAdvance.amount}`);
    console.log(`  Target: sp_payments (unallocated, no sp_adjustments)`);
    console.log(`  Notes: ${rockAdvance.notes}`);
    console.log("");
  }

  const rockInCreditNotes = plan.entities.creditNotes.filter(
    (row) =>
      row.supplierName === "ROCK TRADING" &&
      String(row.referenceNumber || "").toUpperCase() === "ACCOMPTE"
  );
  if (rockInCreditNotes.length > 0) {
    console.error("ERROR: ROCK TRADING ACCOMPTE incorrectly classified as credit note.");
    process.exit(1);
  }

  if (args.execute) {
    assertExecuteSafety(args.allowProduction);

    if (!migrationTotalsMatchVerified(plan)) {
      console.error("REFUSED: Migration totals do not match verified emulator migration.");
      console.error("Expected:", VERIFIED_MIGRATION_TOTALS);
      console.error("Got:", plan.totals);
      process.exit(1);
    }

    if (args.allowProduction) {
      if (args.resumeProduction && !args.allowProduction) {
        console.error("REFUSED: --resume-production requires --allow-production.");
        process.exit(1);
      }

      process.env.GCLOUD_PROJECT = PRODUCTION_PROJECT_ID;
      const preCounts = await countSupplierPaymentCollectionsRest(PRODUCTION_PROJECT_ID);
      console.log("Production preflight counts:", preCounts);
      assertProductionResumeSafety(args, preCounts);

      if (!args.resumeProduction) {
        const backupPath = path.join(
          ROOT,
          `supplier-payment-production-migration-backup-${Date.now()}.json`
        );
        fs.writeFileSync(
          backupPath,
          JSON.stringify(
            {
              generatedAt: new Date().toISOString(),
              projectId: PRODUCTION_PROJECT_ID,
              preMigrationCounts: preCounts,
              verifiedTotals: VERIFIED_MIGRATION_TOTALS,
              planTotals: plan.totals,
              sourceFile: plan.sourceFile,
              entityCounts: {
                suppliers: plan.entities.suppliers.length,
                invoices: plan.entities.invoices.length,
                payments: plan.entities.payments.length,
                advances: plan.entities.advances.length,
                creditNotes: plan.entities.creditNotes.length,
                gifts: plan.entities.gifts.length,
                allocations: plan.entities.allocations.length,
              },
            },
            null,
            2
          ),
          "utf8"
        );
        console.log(`Pre-migration backup/report: ${backupPath}`);
      }
    } else {
      process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
      process.env.GCLOUD_PROJECT ??= "seaboxx-returns";
    }

    printTargetBanner(plan, args);

    if (!args.yes) {
      const confirmed = await askConfirmation();
      if (!confirmed) {
        console.log("Migration cancelled (confirmation not received).");
        process.exit(0);
      }
    }

    console.log("Executing full legacy migration…");
    let result;
    try {
      if (args.allowProduction) {
        await initProductionAccessClient(PRODUCTION_PROJECT_ID, { write: true });
        result = await writeMigrationPlanProduction(plan, PRODUCTION_PROJECT_ID);
      } else {
        result = await writeMigrationPlan(plan);
      }
    } finally {
      deleteTempServiceAccountKey(PRODUCTION_PROJECT_ID);
    }
    plan.executed = result;
    fs.writeFileSync(args.reportPath, JSON.stringify(plan, null, 2), "utf8");
    console.log("Execution complete:", JSON.stringify(result.stats, null, 2));
  } else {
    console.log("Dry-run complete. No Firestore writes performed.");
    console.log("");
    console.log("Idempotency: Re-running migration uses deterministic legacy-* IDs;");
    console.log("existing documents are skipped (no duplicates).");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
