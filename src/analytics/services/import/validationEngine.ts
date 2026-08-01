/**
 * Validation pipeline — architecture stub (Sprint A2).
 * Returns structured validation objects. No UI calculations.
 */

import type {
  AnalyticsValidationCode,
  AnalyticsValidationIssue,
  AnalyticsValidationResult,
} from "../../models/import";

export type ValidatorFn = (
  row: Record<string, unknown>,
  rowIndex: number
) => AnalyticsValidationIssue | null;

function issue(
  code: AnalyticsValidationCode,
  message: string,
  rowIndex?: number,
  field?: string
): AnalyticsValidationIssue {
  return {
    code,
    severity: code === "duplicate_row" ? "warning" : "error",
    message,
    rowIndex,
    field,
  };
}

/** Reusable validators — architecture only; not wired to Excel rows yet. */
export const ANALYTICS_VALIDATORS: Record<string, ValidatorFn> = {
  missingCustomerCode: (row, rowIndex) => {
    const v = row.customerCode;
    if (v === undefined || v === null || String(v).trim() === "") {
      return issue(
        "missing_customer_code",
        "Missing Customer Code",
        rowIndex,
        "customerCode"
      );
    }
    return null;
  },
  missingInvoiceNumber: (row, rowIndex) => {
    const v = row.invoiceNumber;
    if (v === undefined || v === null || String(v).trim() === "") {
      return issue(
        "missing_invoice_number",
        "Missing Invoice Number",
        rowIndex,
        "invoiceNumber"
      );
    }
    return null;
  },
  invalidDate: (row, rowIndex) => {
    const v = row.date ?? row.invoiceDate ?? row.transactionDate;
    if (v === undefined || v === null || String(v).trim() === "") return null;
    const t = Date.parse(String(v));
    if (Number.isNaN(t)) {
      return issue("invalid_date", "Invalid Date", rowIndex, "date");
    }
    return null;
  },
  invalidQuantity: (row, rowIndex) => {
    if (row.quantity === undefined || row.quantity === null) return null;
    const n = Number(row.quantity);
    if (!Number.isFinite(n)) {
      return issue("invalid_quantity", "Invalid Quantity", rowIndex, "quantity");
    }
    return null;
  },
  missingProduct: (row, rowIndex) => {
    const code = row.productCode ?? row.uniqueProductKey;
    if (code === undefined || code === null || String(code).trim() === "") {
      return issue("missing_product", "Missing Product", rowIndex, "productCode");
    }
    return null;
  },
  missingSupplier: (row, rowIndex) => {
    const v = row.supplierName;
    if (v === undefined || v === null || String(v).trim() === "") {
      return issue(
        "missing_supplier",
        "Missing Supplier",
        rowIndex,
        "supplierName"
      );
    }
    return null;
  },
  missingCollection: (row, rowIndex) => {
    const v = row.collectionName;
    if (v === undefined || v === null || String(v).trim() === "") {
      return issue(
        "missing_collection",
        "Missing Collection",
        rowIndex,
        "collectionName"
      );
    }
    return null;
  },
  unknownSalesperson: (row, rowIndex) => {
    const v = row.salespersonName ?? row.salespersonCode;
    if (v === undefined || v === null || String(v).trim() === "") {
      return issue(
        "unknown_salesperson",
        "Unknown Salesperson",
        rowIndex,
        "salespersonName"
      );
    }
    return null;
  },
  duplicateRow: () => null,
};

/**
 * Run a list of validators over placeholder rows.
 * Empty input → empty successful result (no Excel parsing yet).
 */
export function runValidationPipeline(
  rows: Record<string, unknown>[] = [],
  validators: ValidatorFn[] = Object.values(ANALYTICS_VALIDATORS)
): AnalyticsValidationResult {
  const issues: AnalyticsValidationIssue[] = [];
  rows.forEach((row, rowIndex) => {
    for (const validate of validators) {
      const found = validate(row, rowIndex);
      if (found) issues.push(found);
    }
  });
  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  return {
    ok: errorCount === 0,
    issueCount: issues.length,
    errorCount,
    warningCount,
    issues,
  };
}
