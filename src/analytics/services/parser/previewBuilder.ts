/**
 * Parser preview builder (Sprint A3).
 */

import type { ParsedRow, ParserResult } from "../../models/parser";

export const PREVIEW_ROW_LIMIT = 100;

export function buildPreviewRows(rows: ParsedRow[]): ParsedRow[] {
  return rows.slice(0, PREVIEW_ROW_LIMIT);
}

export function summarizeParserResult(result: ParserResult): {
  fileName: string;
  importType: string;
  worksheetName: string;
  rowsRead: number;
  rowsIgnored: number;
  dateRange: string;
  uniqueCustomers: number;
  uniqueProducts: number;
  uniqueSuppliers: number;
  uniqueSalespersons: number;
  uniqueInvoices: number;
} {
  const { statistics: s } = result;
  const dateRange =
    s.earliestDate || s.latestDate
      ? `${s.earliestDate ?? "—"} → ${s.latestDate ?? "—"}`
      : "—";
  return {
    fileName: result.fileName,
    importType: result.importType,
    worksheetName: result.worksheetName,
    rowsRead: result.rowsRead,
    rowsIgnored: result.rowsIgnored,
    dateRange,
    uniqueCustomers: s.uniqueCustomers,
    uniqueProducts: s.uniqueProducts,
    uniqueSuppliers: s.uniqueSuppliers,
    uniqueSalespersons: s.uniqueSalespersons,
    uniqueInvoices: s.uniqueInvoices,
  };
}
