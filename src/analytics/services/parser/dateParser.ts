/**
 * Date parser for Analytics Excel cells (Sprint A3).
 */

import * as XLSX from "xlsx";
import { cellToDisplayText, isBlankCell } from "./cellReader";

/** Returns ISO date YYYY-MM-DD or null when blank; throws conceptually via invalid flag. */
export function parseDateCell(value: unknown): {
  iso: string | null;
  invalid: boolean;
} {
  if (isBlankCell(value)) return { iso: null, invalid: false };

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return { iso: value.toISOString().slice(0, 10), invalid: false };
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    try {
      const parsed = XLSX.SSF.parse_date_code(value);
      if (parsed) {
        const mm = String(parsed.m).padStart(2, "0");
        const dd = String(parsed.d).padStart(2, "0");
        return { iso: `${parsed.y}-${mm}-${dd}`, invalid: false };
      }
    } catch {
      /* fall through */
    }
  }

  const text = cellToDisplayText(value);
  // DD/MM/YYYY or YYYY-MM-DD
  const dmy = text.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (dmy) {
    let y = Number(dmy[3]);
    if (y < 100) y += 2000;
    const m = Number(dmy[2]);
    const d = Number(dmy[1]);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    ) {
      return {
        iso: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        invalid: false,
      };
    }
  }

  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return { iso: `${iso[1]}-${iso[2]}-${iso[3]}`, invalid: false };
  }

  const native = Date.parse(text);
  if (!Number.isNaN(native)) {
    return { iso: new Date(native).toISOString().slice(0, 10), invalid: false };
  }

  return { iso: null, invalid: true };
}
