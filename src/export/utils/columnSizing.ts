/**
 * Column width helpers for PDF / Excel.
 */

import type { ExportColumn, ExportRow } from "../models/ExportTypes";
import { formatExportCell } from "./formatters";

export function estimateColumnWidths(
  columns: ExportColumn[],
  rows: ExportRow[],
  sampleSize = 40
): number[] {
  return columns.map((col) => {
    if (col.width && col.width > 0) return col.width;
    let max = col.label.length;
    const sample = rows.slice(0, sampleSize);
    for (const row of sample) {
      const formatted = formatExportCell(row[col.id], col.format);
      max = Math.max(max, formatted.length);
    }
    return Math.min(42, Math.max(8, max + 2));
  });
}

export function normalizeWidths(widths: number[], totalUnits: number): number[] {
  const sum = widths.reduce((a, b) => a + b, 0) || 1;
  return widths.map((w) => (w / sum) * totalUnits);
}
