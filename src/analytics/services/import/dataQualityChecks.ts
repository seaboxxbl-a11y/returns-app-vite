/**
 * Pre-import data quality checks for Analytics (Phase 6).
 * Warnings only — does not rewrite values to Unknown.
 */

import type { ParsedRow, ParserValidationIssue } from "../../models/parser";

export type DataQualityWarningCode =
  | "missing_date"
  | "missing_customer"
  | "missing_supplier"
  | "missing_collection"
  | "missing_salesperson"
  | "duplicate_invoice_product"
  | "duplicate_product_key";

function isBlank(v: unknown): boolean {
  return v == null || String(v).trim() === "";
}

/**
 * Scan parsed Journal rows and emit soft warnings for missing dimensions
 * and likely duplicates. Never mutates row values.
 */
export function runImportDataQualityChecks(
  rows: ParsedRow[]
): ParserValidationIssue[] {
  const issues: ParserValidationIssue[] = [];
  const invoiceProduct = new Map<string, number>();
  const productKeys = new Map<string, number>();

  for (const row of rows) {
    const excelRow = row.excelRowNumber;
    const v = row.values;

    if (isBlank(v.date)) {
      issues.push({
        code: "missing_date",
        severity: "warning",
        message: `Missing date at row ${excelRow}`,
        rowIndex: excelRow - 1,
        field: "date",
      });
    }
    if (isBlank(v.customerCode) && isBlank(v.customerName)) {
      issues.push({
        code: "missing_customer",
        severity: "warning",
        message: `Missing customer at row ${excelRow}`,
        rowIndex: excelRow - 1,
        field: "customerCode",
      });
    }
    if (isBlank(v.supplierName)) {
      issues.push({
        code: "missing_supplier",
        severity: "warning",
        message: `Missing supplier at row ${excelRow}`,
        rowIndex: excelRow - 1,
        field: "supplierName",
      });
    }
    if (isBlank(v.collection)) {
      issues.push({
        code: "missing_collection",
        severity: "warning",
        message: `Missing collection at row ${excelRow}`,
        rowIndex: excelRow - 1,
        field: "collection",
      });
    }
    if (isBlank(v.salesperson)) {
      issues.push({
        code: "missing_salesperson",
        severity: "warning",
        message: `Missing salesperson at row ${excelRow}`,
        rowIndex: excelRow - 1,
        field: "salesperson",
      });
    }

    const inv = String(v.invoiceNumber ?? "").trim().toLowerCase();
    const prod = String(v.productCode ?? v.productName ?? "")
      .trim()
      .toLowerCase();
    if (inv && prod) {
      const key = `${inv}|${prod}`;
      if (invoiceProduct.has(key)) {
        issues.push({
          code: "duplicate_invoice_product",
          severity: "warning",
          message: `Duplicate invoice+product (${inv} / ${prod}) at row ${excelRow} (also row ${invoiceProduct.get(key)})`,
          rowIndex: excelRow - 1,
          field: "invoiceNumber",
        });
      } else {
        invoiceProduct.set(key, excelRow);
      }
    }

    if (prod) {
      if (productKeys.has(prod) === false) productKeys.set(prod, excelRow);
      // Distinct product keys across file are expected — flag only identical
      // product code with conflicting names is out of scope here.
    }
  }

  return issues;
}

/** Cap issue list for UI preview (full list still available if needed). */
export function summarizeDataQualityIssues(
  issues: ParserValidationIssue[],
  maxSample = 50
): {
  total: number;
  byCode: Record<string, number>;
  sample: ParserValidationIssue[];
} {
  const byCode: Record<string, number> = {};
  for (const i of issues) {
    byCode[i.code] = (byCode[i.code] ?? 0) + 1;
  }
  return {
    total: issues.length,
    byCode,
    sample: issues.slice(0, maxSample),
  };
}
