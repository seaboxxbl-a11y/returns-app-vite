/**
 * Preview statistics builder (Sprint A3).
 * Counts only — no revenue / margin / KPI math.
 */

import type { ParsedRow, PreviewStatistics } from "../../models/parser";

function uniqCount(
  rows: ParsedRow[],
  fields: string[]
): number {
  const set = new Set<string>();
  for (const row of rows) {
    for (const f of fields) {
      const v = row.values[f];
      if (v != null && String(v).trim() !== "") {
        set.add(String(v).trim().toLowerCase());
        break;
      }
    }
  }
  return set.size;
}

export function buildStatistics(
  rows: ParsedRow[],
  rowsIgnored: number
): PreviewStatistics {
  let earliest: string | null = null;
  let latest: string | null = null;

  for (const row of rows) {
    for (const f of ["date", "dueDate"]) {
      const v = row.values[f];
      if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) {
        if (!earliest || v < earliest) earliest = v;
        if (!latest || v > latest) latest = v;
      }
    }
  }

  return {
    rows: rows.length,
    rowsIgnored,
    uniqueInvoices: uniqCount(rows, ["invoiceNumber"]),
    uniqueCustomers: uniqCount(rows, ["customerCode", "customerName"]),
    uniqueProducts: uniqCount(rows, ["productCode", "productName"]),
    uniqueSuppliers: uniqCount(rows, ["supplierName"]),
    uniqueBrands: uniqCount(rows, ["brand"]),
    uniqueCollections: uniqCount(rows, ["collection"]),
    uniqueSalespersons: uniqCount(rows, ["salesperson"]),
    earliestDate: earliest,
    latestDate: latest,
  };
}
