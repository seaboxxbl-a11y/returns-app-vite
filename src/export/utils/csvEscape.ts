/**
 * CSV escaping — UTF-8, locale-independent.
 */

export function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsvLine(cells: string[]): string {
  return cells.map(escapeCsvCell).join(",");
}

/** BOM for Excel-friendly UTF-8 CSV. */
export const CSV_UTF8_BOM = "\uFEFF";
