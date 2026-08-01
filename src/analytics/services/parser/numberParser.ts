/**
 * Number parser for Analytics Excel cells (Sprint A3).
 */

import { cellToDisplayText, isBlankCell } from "./cellReader";

export function parseNumberCell(value: unknown): {
  value: number | null;
  invalid: boolean;
} {
  if (isBlankCell(value)) return { value: null, invalid: false };
  if (typeof value === "number" && Number.isFinite(value)) {
    return { value, invalid: false };
  }
  let text = cellToDisplayText(value);
  text = text.replace(/[%]/g, "").replace(/\s/g, "");
  // European format 1.234,56 → 1234.56
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(text)) {
    text = text.replace(/\./g, "").replace(",", ".");
  } else if (text.includes(",") && !text.includes(".")) {
    text = text.replace(",", ".");
  }
  const n = Number(text);
  if (!Number.isFinite(n)) return { value: null, invalid: true };
  return { value: n, invalid: false };
}
