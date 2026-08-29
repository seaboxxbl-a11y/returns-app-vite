/**
 * Legacy Seaboxx supplier payment Excel — row parsing, classification, and migration plan.
 *
 * Business rule: "ROCK TRADING -ACCOMPTE" + FACTURE "ACOMPTE" is a supplier advance
 * (sp_payments, unallocated), NOT a credit note — even when STATUT = "Credt Note".
 */

const crypto = require("crypto");

const COL = {
  NO: 0,
  FACTURE: 1,
  BON_COMMANDE: 2,
  DATE_FACTURE: 3,
  PAIEMENT_DUE: 4,
  FOURNISSEUR: 5,
  CREDIT_JOURS: 6,
  URGENCE: 7,
  MONTANT_INITIALE: 8,
  EURO_PAYE: 9,
  PART2: 10,
  PART3: 11,
  USD_PAYE: 12,
  MONTANT_PAYE_TOTAL: 13,
  SOLDE_RESTANT: 14,
  DATE_PAIEMENT: 15,
  STATUT: 16,
  PAYER_VIA: 17,
  NOTES: 18,
};

const HEADER_ROW_INDEX = 3;
const DATA_START_INDEX = 4;

const TEST_SUPPLIER_PATTERNS = [
  /^TEST\s/i,
  /^TEST SUPPLIER/i,
];

/** Rows kept blocked for manual review (dual-currency, etc.). */
const MANUAL_REVIEW_EXCEL_ROWS = new Set([183]);

/** Payments imported unallocated despite invoice reference (currency mismatch). */
const NO_ALLOCATION_EXCEL_ROWS = new Set([324]);

function normalizeText(value) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeStatus(value) {
  return normalizeText(value).toLowerCase();
}

function parseAmount(value) {
  if (value == null || value === "") return 0;
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value * 100) / 100;
  }
  const n = Number(String(value).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function excelSerialToIso(serial) {
  if (serial == null || serial === "") return null;
  if (typeof serial === "string") {
    const trimmed = serial.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  }
  const n = Number(serial);
  if (!Number.isFinite(n) || n < 1) return null;
  const utc = new Date(Date.UTC(1899, 11, 30 + Math.floor(n)));
  return utc.toISOString().slice(0, 10);
}

function isNumericExcelNo(value) {
  if (value == null || value === "") return false;
  if (typeof value === "number" && Number.isFinite(value)) return true;
  return /^\d+$/.test(String(value).trim());
}

function isTestSupplier(name) {
  const normalized = normalizeText(name);
  if (!normalized) return false;
  return TEST_SUPPLIER_PATTERNS.some((re) => re.test(normalized));
}

/**
 * Strip legacy "-ACOMPTE" / "-ACCOMPTE" suffix from supplier name.
 */
function normalizeLegacySupplierName(rawSupplier) {
  return normalizeText(rawSupplier)
    .replace(/\s*-ACOMPTE\s*$/i, "")
    .replace(/\s*-ACCOMPTE\s*$/i, "")
    .trim();
}

function normalizeInvoiceKey(supplierName, invoiceNumber) {
  return `${normalizeLegacySupplierName(supplierName).toUpperCase()}|${normalizeText(invoiceNumber).toUpperCase()}`;
}

function isSupplierAdvanceRow(parsed) {
  const facture = normalizeText(parsed.invoiceReference).toUpperCase();
  const supplierRaw = normalizeText(parsed.supplierRaw);

  if (facture === "ACOMPTE" || facture === "ACCOMPTE") return true;
  if (/-ACOMPTE$/i.test(supplierRaw) || /-ACCOMPTE$/i.test(supplierRaw)) return true;

  return false;
}

/**
 * Infer currency from Excel payment columns and workbook structure.
 *
 * This sheet separates EUR payments (EURO payé) from USD payments (USD payé).
 * MONTANT INITIALE / SOLDE RESTANT / MONTANT PAYÉ (when USD column is empty)
 * are treated as EUR — not a blind default, but derived from column layout.
 */
function inferCurrencyDetailed(parsed) {
  const usd = parseAmount(parsed.usdPaid);
  const eur = parseAmount(parsed.euroPaid);
  const init = parseAmount(parsed.initialAmount);
  const paid = parseAmount(parsed.totalPaid);
  const remaining = parseAmount(parsed.remainingBalance);

  if (eur > 0 && usd > 0) {
    return {
      currency: null,
      ambiguous: true,
      reason: "Both EURO (payé) and USD (payé) columns have values",
    };
  }
  if (usd > 0) return { currency: "USD", ambiguous: false, reason: null };
  if (eur > 0) return { currency: "EUR", ambiguous: false, reason: null };

  const baseAmount = init || paid || remaining;
  if (baseAmount > 0 && usd <= 0) {
    return {
      currency: "EUR",
      ambiguous: false,
      reason: null,
      inferredFrom: "workbook_context_eur_unless_usd_column",
    };
  }

  return {
    currency: null,
    ambiguous: true,
    reason: "No amount columns available to infer currency",
  };
}

function rowAmountCandidates(parsed) {
  return {
    initial: parseAmount(parsed.initialAmount),
    euro: parseAmount(parsed.euroPaid),
    usd: parseAmount(parsed.usdPaid),
    paid: parseAmount(parsed.totalPaid),
    remaining: parseAmount(parsed.remainingBalance),
  };
}

function advancePaymentAmount(parsed) {
  const amounts = rowAmountCandidates(parsed);
  if (amounts.initial > 0) return amounts.initial;
  if (amounts.paid > 0) return amounts.paid;
  if (amounts.euro > 0) return amounts.euro;
  if (amounts.usd > 0) return amounts.usd;
  return 0;
}

function adjustmentAmount(parsed) {
  const amounts = rowAmountCandidates(parsed);
  return (
    amounts.initial ||
    amounts.euro ||
    amounts.usd ||
    amounts.paid ||
    amounts.remaining ||
    0
  );
}

function mapPaidVia(raw) {
  const value = normalizeText(raw);
  if (!value) return "Other";
  const allowed = [
    "MCB IB",
    "AfrAsia IB",
    "Import Loan",
    "Import Loan - AfrAsia",
    "Other",
  ];
  if (allowed.includes(value)) return value;
  if (/import loan.*afrasia/i.test(value)) return "Import Loan - AfrAsia";
  if (/import loan/i.test(value)) return "Import Loan";
  if (/mcb/i.test(value)) return "MCB IB";
  if (/afrasia/i.test(value)) return "AfrAsia IB";
  return "Other";
}

function parseLegacyRow(row, rowIndex) {
  const excelRowNumber = rowIndex + 1;
  const supplierRaw = normalizeText(row[COL.FOURNISSEUR]);
  const currencyInfo = inferCurrencyDetailed({
    initialAmount: row[COL.MONTANT_INITIALE],
    euroPaid: row[COL.EURO_PAYE],
    usdPaid: row[COL.USD_PAYE],
    totalPaid: row[COL.MONTANT_PAYE_TOTAL],
  });

  const parsed = {
    excelRowNumber,
    excelNo: row[COL.NO],
    invoiceReference: normalizeText(row[COL.FACTURE]),
    purchaseOrder: normalizeText(row[COL.BON_COMMANDE]) || null,
    invoiceDate: excelSerialToIso(row[COL.DATE_FACTURE]),
    paymentDueDate: excelSerialToIso(row[COL.PAIEMENT_DUE]),
    supplierRaw,
    supplierName: normalizeLegacySupplierName(supplierRaw),
    creditDays: parseAmount(row[COL.CREDIT_JOURS]) || null,
    urgency: normalizeText(row[COL.URGENCE]) || null,
    initialAmount: row[COL.MONTANT_INITIALE],
    euroPaid: row[COL.EURO_PAYE],
    usdPaid: row[COL.USD_PAYE],
    totalPaid: row[COL.MONTANT_PAYE_TOTAL],
    remainingBalance: row[COL.SOLDE_RESTANT],
    paymentDate: excelSerialToIso(row[COL.DATE_PAIEMENT]),
    statusRaw: normalizeText(row[COL.STATUT]),
    statusNormalized: normalizeStatus(row[COL.STATUT]),
    paidViaRaw: normalizeText(row[COL.PAYER_VIA]),
    notesRaw: normalizeText(row[COL.NOTES]) || null,
    currency: currencyInfo.currency,
    currencyAmbiguous: currencyInfo.ambiguous,
    currencyReason: currencyInfo.reason,
  };
  return parsed;
}

function isRowEmpty(row) {
  return !row.some((cell) => normalizeText(cell) !== "");
}

function shouldSkipParsedRow(parsed) {
  if (!isNumericExcelNo(parsed.excelNo)) {
    return { skip: true, reason: "Non-data row (summary/footer or missing NO.)" };
  }
  if (!parsed.supplierName) {
    return { skip: true, reason: "Missing supplier name" };
  }
  if (isTestSupplier(parsed.supplierRaw) || isTestSupplier(parsed.supplierName)) {
    return { skip: true, reason: "Test supplier excluded from migration" };
  }
  return { skip: false };
}

function classifyLegacyRow(parsed) {
  const skipInfo = shouldSkipParsedRow(parsed);
  if (skipInfo.skip) {
    return { kind: "skip", reason: skipInfo.reason };
  }

  if (isSupplierAdvanceRow(parsed)) {
    const amount = advancePaymentAmount(parsed);
    if (amount <= 0) {
      return {
        kind: "needs_review",
        reason: "Supplier advance row has no positive amount",
        supplierName: parsed.supplierName,
        invoiceReference: parsed.invoiceReference || null,
        amount: 0,
        classificationHint: "supplier_advance",
      };
    }
    if (parsed.currencyAmbiguous) {
      return {
        kind: "needs_review",
        reason: parsed.currencyReason || "Currency could not be determined for advance",
        supplierName: parsed.supplierName,
        invoiceReference: parsed.invoiceReference || null,
        amount,
        classificationHint: "supplier_advance",
      };
    }
    return {
      kind: "supplier_advance",
      supplierName: parsed.supplierName,
      paymentReference: "ACOMPTE",
      amount,
      currency: parsed.currency,
      paymentDate: parsed.paymentDate,
      paidVia: mapPaidVia(parsed.paidViaRaw),
      allocatedAmount: 0,
      notes: buildAdvanceNotes(parsed),
      legacyStatusPreserved: parsed.statusRaw || null,
    };
  }

  const status = parsed.statusNormalized;

  if (status === "credt note" || status === "credit note") {
    const amount = adjustmentAmount(parsed);
    if (amount <= 0) {
      return {
        kind: "skip",
        reason: "Zero-value row excluded from migration",
      };
    }
    if (parsed.currencyAmbiguous) {
      return {
        kind: "needs_review",
        reason: parsed.currencyReason || "Currency could not be determined for credit note",
        supplierName: parsed.supplierName,
        invoiceReference: parsed.invoiceReference || null,
        amount,
        classificationHint: "credit_note",
      };
    }
    return {
      kind: "credit_note",
      supplierName: parsed.supplierName,
      referenceNumber: parsed.invoiceReference || null,
      amount,
      currency: parsed.currency,
      date: parsed.invoiceDate || parsed.paymentDate,
      notes: buildLegacyNotes(parsed, "credit_note"),
      legacyStatusPreserved: parsed.statusRaw,
    };
  }

  if (status === "cadeau" || status === "gift") {
    const amount = adjustmentAmount(parsed);
    if (amount <= 0) {
      return {
        kind: "needs_review",
        reason: "Gift row has no positive amount",
        supplierName: parsed.supplierName,
        invoiceReference: parsed.invoiceReference || null,
        amount: 0,
        classificationHint: "gift",
      };
    }
    if (parsed.currencyAmbiguous) {
      return {
        kind: "needs_review",
        reason: parsed.currencyReason || "Currency could not be determined for gift",
        supplierName: parsed.supplierName,
        invoiceReference: parsed.invoiceReference || null,
        amount,
        classificationHint: "gift",
      };
    }
    return {
      kind: "gift",
      supplierName: parsed.supplierName,
      referenceNumber: parsed.invoiceReference || null,
      amount,
      currency: parsed.currency,
      date: parsed.invoiceDate || parsed.paymentDate,
      notes: buildLegacyNotes(parsed, "gift"),
      legacyStatusPreserved: parsed.statusRaw,
    };
  }

  if (status === "payer") {
    const amounts = rowAmountCandidates(parsed);
    const paid = amounts.paid || amounts.euro || amounts.usd;

    if (
      paid <= 0 &&
      (amounts.initial > 0 || amounts.remaining > 0) &&
      parsed.invoiceReference
    ) {
      const amount = amounts.initial || amounts.remaining;
      if (parsed.currencyAmbiguous) {
        return {
          kind: "needs_review",
          reason: parsed.currencyReason || "Currency could not be determined for invoice",
          supplierName: parsed.supplierName,
          invoiceReference: parsed.invoiceReference,
          amount,
          classificationHint: "invoice",
        };
      }
      return {
        kind: "invoice",
        supplierName: parsed.supplierName,
        invoiceNumber: parsed.invoiceReference,
        amount,
        currency: parsed.currency,
        invoiceDate: parsed.invoiceDate,
        dueDate: parsed.paymentDueDate,
        purchaseOrder: parsed.purchaseOrder,
        creditDays: parsed.creditDays,
        urgency: parsed.urgency,
        notes: `${buildLegacyNotes(parsed, "invoice")} | Originally STATUT "Payer" with no payment amount; treated as open invoice`,
        legacyStatusPreserved: parsed.statusRaw,
        sourceKind: "mislabelled_payer",
      };
    }

    if (paid > 0) {
      if (parsed.currencyAmbiguous || MANUAL_REVIEW_EXCEL_ROWS.has(parsed.excelRowNumber)) {
        return {
          kind: "needs_review",
          reason: parsed.currencyReason || "Currency could not be determined for payment",
          supplierName: parsed.supplierName,
          invoiceReference: parsed.invoiceReference || null,
          amount: paid,
          classificationHint: "payment",
        };
      }
      return {
        kind: "payment",
        supplierName: parsed.supplierName,
        paymentReference: parsed.invoiceReference || parsed.paidViaRaw || null,
        amount: paid,
        currency: parsed.currency,
        paymentDate: parsed.paymentDate,
        paidVia: mapPaidVia(parsed.paidViaRaw),
        invoiceReference: parsed.invoiceReference || null,
        notes: buildLegacyNotes(parsed, "payment"),
        legacyStatusPreserved: parsed.statusRaw,
        skipAllocation: NO_ALLOCATION_EXCEL_ROWS.has(parsed.excelRowNumber),
      };
    }

    if (amounts.initial <= 0 && amounts.remaining <= 0) {
      return {
        kind: "skip",
        reason: "Zero-value row excluded from migration",
      };
    }
  }

  if (status === "n.payer" || status === "npayer" || status === "non payer") {
    const amounts = rowAmountCandidates(parsed);
    const amount =
      amounts.initial ||
      amounts.remaining ||
      amounts.euro ||
      amounts.usd;
    if (amount > 0 && parsed.invoiceReference) {
      if (parsed.currencyAmbiguous) {
        return {
          kind: "needs_review",
          reason: parsed.currencyReason || "Currency could not be determined for invoice",
          supplierName: parsed.supplierName,
          invoiceReference: parsed.invoiceReference,
          amount,
          classificationHint: "invoice",
        };
      }
      return {
        kind: "invoice",
        supplierName: parsed.supplierName,
        invoiceNumber: parsed.invoiceReference,
        amount,
        currency: parsed.currency,
        invoiceDate: parsed.invoiceDate,
        dueDate: parsed.paymentDueDate,
        purchaseOrder: parsed.purchaseOrder,
        creditDays: parsed.creditDays,
        urgency: parsed.urgency,
        notes: buildLegacyNotes(parsed, "invoice"),
        legacyStatusPreserved: parsed.statusRaw,
        sourceKind: "n_payer",
      };
    }
    if (parsed.invoiceReference) {
      return {
        kind: "needs_review",
        reason: "Open invoice row (N.Payer) has no positive amount",
        supplierName: parsed.supplierName,
        invoiceReference: parsed.invoiceReference,
        amount: 0,
        classificationHint: "invoice",
      };
    }
  }

  return {
    kind: "unclassified",
    reason: `Unhandled STATUT "${parsed.statusRaw || "(blank)"}"`,
    supplierName: parsed.supplierName,
    invoiceReference: parsed.invoiceReference,
    amount: 0,
    classificationHint: parsed.statusRaw || "(blank)",
  };
}

function buildAdvanceNotes(parsed) {
  const parts = [`Legacy Excel entry: ${parsed.supplierRaw}`];
  if (parsed.statusRaw) {
    parts.push(`Original Excel STATUT: ${parsed.statusRaw}`);
  }
  parts.push(`Excel row ${parsed.excelRowNumber}`);
  if (parsed.notesRaw) {
    parts.push(parsed.notesRaw);
  }
  return parts.join(" | ");
}

function buildLegacyNotes(parsed, entityKind) {
  const parts = [`Legacy Excel ${entityKind} (row ${parsed.excelRowNumber})`];
  if (parsed.statusRaw) parts.push(`STATUT: ${parsed.statusRaw}`);
  if (parsed.paidViaRaw) parts.push(`PAYER VIA: ${parsed.paidViaRaw}`);
  if (parsed.notesRaw) parts.push(parsed.notesRaw);
  return parts.join(" | ");
}

function parseLegacySupplierPaymentSheet(rows) {
  const parsedRows = [];
  for (let i = DATA_START_INDEX; i < rows.length; i++) {
    const row = rows[i];
    if (isRowEmpty(row)) continue;
    const parsed = parseLegacyRow(row, i);
    const classification = classifyLegacyRow(parsed);
    parsedRows.push({ parsed, classification });
  }
  return parsedRows;
}

function supplierDocId(name) {
  const slug = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const hash = crypto.createHash("sha256").update(name.trim()).digest("hex").slice(0, 8);
  return `legacy-${slug}-${hash}`;
}

function invoiceDocId(supplierName, invoiceNumber) {
  const key = normalizeInvoiceKey(supplierName, invoiceNumber);
  return `legacy-inv-${crypto.createHash("sha256").update(key).digest("hex").slice(0, 16)}`;
}

function paymentDocId(excelRow) {
  return `legacy-pay-${crypto.createHash("sha256").update(`row:${excelRow}`).digest("hex").slice(0, 16)}`;
}

function adjustmentDocId(excelRow) {
  return `legacy-adj-${crypto.createHash("sha256").update(`row:${excelRow}`).digest("hex").slice(0, 16)}`;
}

function allocationDocId(paymentId, invoiceId, excelRow) {
  const key = `${paymentId}|${invoiceId}|${excelRow}`;
  return `legacy-alloc-${crypto.createHash("sha256").update(key).digest("hex").slice(0, 16)}`;
}

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

function addCurrencyTotal(totals, currency, amount) {
  if (!currency || !Number.isFinite(amount)) return;
  if (!totals[currency]) totals[currency] = { count: 0, total: 0 };
  totals[currency].count += 1;
  totals[currency].total = roundMoney(totals[currency].total + amount);
}

function fingerprintRow(parsed, classification) {
  const amounts = rowAmountCandidates(parsed);
  const amount =
    classification.amount ||
    amounts.paid ||
    amounts.initial ||
    amounts.remaining ||
    amounts.euro ||
    amounts.usd ||
    0;
  return [
    parsed.supplierName,
    parsed.invoiceReference,
    parsed.statusRaw,
    amount,
    parsed.paymentDate || parsed.invoiceDate || "",
  ].join("|");
}

/**
 * Build the full migration plan: suppliers, invoices (open + paid), payments,
 * adjustments, allocations, duplicates, and review items.
 */
function buildMigrationPlan(parsedRows) {
  const duplicates = [];
  const seenFingerprints = new Map();
  const needsReview = [];
  const skipped = [];
  const supplierVariants = new Map();

  const registerSupplierVariant = (canonicalName, rawName) => {
    if (!supplierVariants.has(canonicalName)) {
      supplierVariants.set(canonicalName, new Set());
    }
    if (rawName) supplierVariants.get(canonicalName).add(rawName);
  };

  const payments = [];
  const advances = [];
  const creditNotes = [];
  const gifts = [];
  const openInvoices = [];

  for (const entry of parsedRows) {
    const { parsed, classification } = entry;

    if (classification.kind === "skip") {
      skipped.push({ excelRow: parsed.excelRowNumber, reason: classification.reason });
      continue;
    }

    if (classification.kind === "needs_review" || classification.kind === "unclassified") {
      needsReview.push({
        excelRow: parsed.excelRowNumber,
        supplier: classification.supplierName || parsed.supplierName,
        reference: classification.invoiceReference || parsed.invoiceReference || null,
        amount: classification.amount || 0,
        classification: classification.classificationHint || classification.kind,
        reason: classification.reason,
      });
      continue;
    }

    registerSupplierVariant(classification.supplierName, parsed.supplierRaw);

    const fp = fingerprintRow(parsed, classification);
    if (seenFingerprints.has(fp)) {
      duplicates.push({
        excelRow: parsed.excelRowNumber,
        duplicateOfExcelRow: seenFingerprints.get(fp),
        fingerprint: fp,
        handling: "Skip write; first row wins (idempotent legacyExcelRow key)",
      });
      continue;
    }
    seenFingerprints.set(fp, parsed.excelRowNumber);

    switch (classification.kind) {
      case "supplier_advance":
        advances.push({
          excelRow: parsed.excelRowNumber,
          paymentId: paymentDocId(parsed.excelRowNumber),
          ...classification,
          supplierRaw: parsed.supplierRaw,
          targetCollection: "sp_payments",
        });
        break;
      case "credit_note":
        creditNotes.push({
          excelRow: parsed.excelRowNumber,
          adjustmentId: adjustmentDocId(parsed.excelRowNumber),
          ...classification,
        });
        break;
      case "gift":
        gifts.push({
          excelRow: parsed.excelRowNumber,
          adjustmentId: adjustmentDocId(parsed.excelRowNumber),
          ...classification,
        });
        break;
      case "payment":
        payments.push({
          excelRow: parsed.excelRowNumber,
          paymentId: paymentDocId(parsed.excelRowNumber),
          ...classification,
        });
        break;
      case "invoice":
        openInvoices.push({
          excelRow: parsed.excelRowNumber,
          invoiceId: invoiceDocId(classification.supplierName, classification.invoiceNumber),
          ...classification,
        });
        break;
      default:
        needsReview.push({
          excelRow: parsed.excelRowNumber,
          supplier: parsed.supplierName,
          reference: parsed.invoiceReference || null,
          amount: 0,
          classification: classification.kind,
          reason: classification.reason || "Unhandled classification",
        });
        break;
    }
  }

  const invoiceRegistry = new Map();

  const upsertInvoice = (record) => {
    const key = normalizeInvoiceKey(record.supplierName, record.invoiceNumber);
    const existing = invoiceRegistry.get(key);
    if (!existing) {
      invoiceRegistry.set(key, { ...record, invoiceKey: key, sourceRows: [record.excelRow] });
      return;
    }
    if (existing.currency !== record.currency) {
      return;
    }
    existing.sourceRows.push(record.excelRow);
    if (record.amount > existing.amount) existing.amount = record.amount;
    if (!existing.invoiceDate && record.invoiceDate) existing.invoiceDate = record.invoiceDate;
    if (!existing.dueDate && record.dueDate) existing.dueDate = record.dueDate;
    if (!existing.purchaseOrder && record.purchaseOrder) existing.purchaseOrder = record.purchaseOrder;
    if (record.sourceKind === "n_payer" || record.sourceKind === "mislabelled_payer") {
      existing.amount = record.amount;
      existing.sourceKind = record.sourceKind;
    }
  };

  for (const inv of openInvoices) {
    upsertInvoice({
      excelRow: inv.excelRow,
      invoiceId: inv.invoiceId,
      supplierName: inv.supplierName,
      invoiceNumber: inv.invoiceNumber,
      amount: inv.amount,
      currency: inv.currency,
      invoiceDate: inv.invoiceDate,
      dueDate: inv.dueDate,
      purchaseOrder: inv.purchaseOrder,
      creditDays: inv.creditDays,
      urgency: inv.urgency,
      notes: inv.notes,
      sourceKind: inv.sourceKind || "n_payer",
    });
  }

  for (const pay of payments) {
    if (!pay.invoiceReference) continue;
    const refUpper = normalizeText(pay.invoiceReference).toUpperCase();
    if (refUpper === "ACOMPTE" || refUpper === "ACCOMPTE") continue;

    upsertInvoice({
      excelRow: pay.excelRow,
      invoiceId: invoiceDocId(pay.supplierName, pay.invoiceReference),
      supplierName: pay.supplierName,
      invoiceNumber: pay.invoiceReference,
      amount: pay.amount,
      currency: pay.currency,
      invoiceDate: null,
      dueDate: null,
      purchaseOrder: null,
      creditDays: null,
      urgency: null,
      notes: `Derived from paid Excel row ${pay.excelRow}`,
      sourceKind: "payer_derived",
    });
  }

  for (const pay of payments) {
    if (!pay.invoiceReference) continue;
    const key = normalizeInvoiceKey(pay.supplierName, pay.invoiceReference);
    const inv = invoiceRegistry.get(key);
    if (!inv) continue;
    if (inv.sourceKind === "payer_derived") {
      const relatedPayments = payments.filter(
        (p) =>
          p.invoiceReference &&
          normalizeInvoiceKey(p.supplierName, p.invoiceReference) === key &&
          p.currency === inv.currency
      );
      const paymentSum = roundMoney(
        relatedPayments.reduce((sum, p) => sum + p.amount, 0)
      );
      inv.amount = Math.max(inv.amount, paymentSum);
    }
  }

  const invoices = Array.from(invoiceRegistry.values()).map((inv) => ({
    excelRow: inv.sourceRows[0],
    sourceRows: inv.sourceRows,
    invoiceId: inv.invoiceId,
    supplierName: inv.supplierName,
    supplierId: supplierDocId(inv.supplierName),
    invoiceNumber: inv.invoiceNumber,
    amount: inv.amount,
    currency: inv.currency,
    invoiceDate: inv.invoiceDate,
    dueDate: inv.dueDate,
    purchaseOrder: inv.purchaseOrder,
    creditDays: inv.creditDays,
    urgency: inv.urgency,
    notes: inv.notes,
    sourceKind: inv.sourceKind,
    targetCollection: "sp_invoices",
  }));

  const allocations = [];
  const invoiceAllocated = new Map();
  const importedWithoutAllocation = [];

  for (const pay of payments) {
    if (!pay.invoiceReference) {
      pay.allocationStatus = "unallocated";
      pay.allocatedAmount = 0;
      continue;
    }

    const refUpper = normalizeText(pay.invoiceReference).toUpperCase();
    if (refUpper === "ACOMPTE" || refUpper === "ACCOMPTE") {
      pay.allocationStatus = "unallocated";
      pay.allocatedAmount = 0;
      continue;
    }

    const key = normalizeInvoiceKey(pay.supplierName, pay.invoiceReference);
    const inv = invoiceRegistry.get(key);

    if (pay.skipAllocation || NO_ALLOCATION_EXCEL_ROWS.has(pay.excelRow)) {
      pay.allocationStatus = "unallocated";
      pay.allocatedAmount = 0;
      pay.allocationNote =
        inv && inv.currency !== pay.currency
          ? `Imported without allocation: payment ${pay.currency} vs invoice ${inv.currency}`
          : "Imported without allocation per migration rule";
      importedWithoutAllocation.push({
        excelRow: pay.excelRow,
        supplier: pay.supplierName,
        paymentReference: pay.invoiceReference,
        paymentAmount: pay.amount,
        paymentCurrency: pay.currency,
        invoiceId: inv?.invoiceId || null,
        invoiceCurrency: inv?.currency || null,
        invoiceAmount: inv?.amount || null,
        reason: pay.allocationNote,
      });
      continue;
    }

    if (!inv) {
      pay.allocationStatus = "needs_review";
      pay.allocatedAmount = 0;
      needsReview.push({
        excelRow: pay.excelRow,
        supplier: pay.supplierName,
        reference: pay.invoiceReference,
        amount: pay.amount,
        classification: "payment",
        reason: "Payment references invoice not found in migration plan",
      });
      continue;
    }

    if (inv.currency !== pay.currency) {
      pay.allocationStatus = "needs_review";
      pay.allocatedAmount = 0;
      needsReview.push({
        excelRow: pay.excelRow,
        supplier: pay.supplierName,
        reference: pay.invoiceReference,
        amount: pay.amount,
        classification: "payment",
        reason: `Payment currency ${pay.currency} does not match invoice currency ${inv.currency}`,
      });
      continue;
    }

    const already = invoiceAllocated.get(inv.invoiceId) || 0;
    const remaining = roundMoney(inv.amount - already);
    if (remaining <= 0) {
      pay.allocationStatus = "unallocated";
      pay.allocatedAmount = 0;
      needsReview.push({
        excelRow: pay.excelRow,
        supplier: pay.supplierName,
        reference: pay.invoiceReference,
        amount: pay.amount,
        classification: "payment",
        reason: "Invoice already fully allocated; payment left unallocated for review",
      });
      continue;
    }

    const allocAmount = roundMoney(Math.min(pay.amount, remaining));
    invoiceAllocated.set(inv.invoiceId, roundMoney(already + allocAmount));

    pay.allocationStatus = allocAmount >= pay.amount ? "allocated" : "partial";
    pay.allocatedAmount = allocAmount;

    allocations.push({
      excelRow: pay.excelRow,
      allocationId: allocationDocId(pay.paymentId, inv.invoiceId, pay.excelRow),
      paymentId: pay.paymentId,
      invoiceId: inv.invoiceId,
      supplierId: supplierDocId(pay.supplierName),
      supplierName: pay.supplierName,
      amount: allocAmount,
      currency: pay.currency,
      targetCollection: "sp_allocations",
    });

    if (allocAmount < pay.amount) {
      needsReview.push({
        excelRow: pay.excelRow,
        supplier: pay.supplierName,
        reference: pay.invoiceReference,
        amount: pay.amount,
        classification: "payment",
        reason: `Partial allocation only (${allocAmount} of ${pay.amount}); remainder unallocated`,
      });
    }
  }

  for (const adv of advances) {
    adv.allocationStatus = "unallocated";
    adv.allocatedAmount = 0;
  }

  const supplierNames = new Set();
  for (const list of [invoices, payments, advances, creditNotes, gifts]) {
    for (const row of list) supplierNames.add(row.supplierName);
  }

  const suppliers = Array.from(supplierNames)
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({
      name,
      supplierId: supplierDocId(name),
      rawVariants: Array.from(supplierVariants.get(name) || [name]).sort(),
      targetCollection: "sp_suppliers",
    }));

  const mergedSuppliers = suppliers
    .filter((s) => s.rawVariants.length > 1)
    .map((s) => ({
      canonical: s.name,
      variants: s.rawVariants,
      reason: "Multiple Excel supplier spellings normalize to one supplier",
    }));

  const invoiceTotals = {};
  for (const inv of invoices) addCurrencyTotal(invoiceTotals, inv.currency, inv.amount);

  const paymentTotals = {};
  for (const pay of payments) addCurrencyTotal(paymentTotals, pay.currency, pay.amount);
  for (const adv of advances) addCurrencyTotal(paymentTotals, adv.currency, adv.amount);

  const creditNoteTotals = {};
  for (const row of creditNotes) addCurrencyTotal(creditNoteTotals, row.currency, row.amount);

  const giftTotals = {};
  for (const row of gifts) addCurrencyTotal(giftTotals, row.currency, row.amount);

  const allocatedPayments = payments.filter((p) => p.allocatedAmount > 0).length;
  const unallocatedPayments = payments.filter((p) => p.allocatedAmount === 0).length;

  return {
    generatedAt: new Date().toISOString(),
    totals: {
      rowsParsed: parsedRows.length,
      skipped: skipped.length,
      needsReview: needsReview.length,
      duplicates: duplicates.length,
      suppliers: suppliers.length,
      invoices: invoices.length,
      invoicesFromOpenRows: openInvoices.length,
      invoicesDerivedFromPayments: invoices.filter((i) => i.sourceKind === "payer_derived").length,
      payments: payments.length,
      supplierAdvances: advances.length,
      creditNotes: creditNotes.length,
      gifts: gifts.length,
      allocations: allocations.length,
      allocatedPayments,
      unallocatedPayments,
      importedWithoutAllocation: importedWithoutAllocation.length,
    },
    suppliers: {
      unique: suppliers,
      merged: mergedSuppliers,
      ambiguous: [],
      testSuppliersExcluded: true,
    },
    invoices: {
      count: invoices.length,
      byCurrency: invoiceTotals,
      fromOpenRows: openInvoices.length,
      derivedFromPayments: invoices.filter((i) => i.sourceKind === "payer_derived").length,
    },
    payments: {
      count: payments.length,
      advances: advances.length,
      byCurrency: paymentTotals,
      allocatedCount: allocatedPayments,
      unallocatedCount: unallocatedPayments,
      advanceCount: advances.length,
    },
    creditNotes: {
      count: creditNotes.length,
      byCurrency: creditNoteTotals,
    },
    gifts: {
      count: gifts.length,
      byCurrency: giftTotals,
    },
    allocations: {
      count: allocations.length,
    },
    entities: {
      suppliers,
      invoices,
      payments,
      advances,
      creditNotes,
      gifts,
      allocations,
    },
    unallocatedSupplierPaymentsAdvances: advances,
    importedWithoutAllocation,
    needsReview,
    duplicates,
    skipped,
    idempotency: {
      strategy: "Deterministic legacy-* document IDs from supplier name, invoice key, or Excel row number",
      keys: {
        supplier: "legacy-{slug}-{sha8(name)}",
        invoice: "legacy-inv-{sha16(supplier|invoiceNumber)}",
        payment: "legacy-pay-{sha16(row:excelRow)}",
        adjustment: "legacy-adj-{sha16(row:excelRow)}",
        allocation: "legacy-alloc-{sha16(paymentId|invoiceId|excelRow)}",
      },
      rerunBehavior: "Existing documents with same ID are skipped (no duplicates on second run)",
    },
  };
}

/** @deprecated Use buildMigrationPlan for full reports. */
function buildMigrationReport(parsedRows) {
  const plan = buildMigrationPlan(parsedRows);
  return {
    ...plan,
    mode: "dry-run",
    payments: plan.entities.payments,
    invoices: plan.entities.invoices,
    creditNotes: plan.entities.creditNotes,
    gifts: plan.entities.gifts,
    unallocatedSupplierPaymentsAdvances: plan.entities.advances,
    unclassified: plan.needsReview.filter((r) => r.classification === "(blank)" || !r.classification),
    errors: [],
    totals: {
      rows: plan.totals.rowsParsed,
      supplierAdvances: plan.totals.supplierAdvances,
      creditNotes: plan.totals.creditNotes,
      gifts: plan.totals.gifts,
      payments: plan.totals.payments,
      invoices: plan.totals.invoicesFromOpenRows,
      skipped: plan.totals.skipped,
      errors: 0,
      unclassified: plan.totals.needsReview,
    },
  };
}

module.exports = {
  COL,
  HEADER_ROW_INDEX,
  DATA_START_INDEX,
  normalizeLegacySupplierName,
  normalizeInvoiceKey,
  isSupplierAdvanceRow,
  isTestSupplier,
  isNumericExcelNo,
  inferCurrencyDetailed,
  parseLegacyRow,
  classifyLegacyRow,
  parseLegacySupplierPaymentSheet,
  buildMigrationPlan,
  buildMigrationReport,
  supplierDocId,
  invoiceDocId,
  paymentDocId,
  adjustmentDocId,
  allocationDocId,
  excelSerialToIso,
  parseAmount,
};
