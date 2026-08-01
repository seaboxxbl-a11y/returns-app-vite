/**
 * Canal de Vente Excel parse + validation (Sprint 3A).
 * Supports .xls and .xlsx via SheetJS. No Firestore access.
 */

import * as XLSX from "xlsx";
import type { CanalDeVenteParsedRow } from "../types/canalDeVenteImport";

/** Required Canal de Vente header names (normalised). */
export const CANAL_REQUIRED_COLUMNS = [
  "CODE",
  "NOM",
  "CANAL_DE_VENTE",
  "CAT_CLIENT",
  "DATE",
  "TICKET",
] as const;

export type CanalRequiredColumn = (typeof CANAL_REQUIRED_COLUMNS)[number];

export class CanalDeVenteParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CanalDeVenteParseError";
  }
}

/** Normalise a header cell for column matching. */
export function normaliseHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_")
    .replace(/[^\w]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

/** Trim and collapse internal whitespace. */
export function normaliseText(value: unknown): string {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Convert Excel date serials / Date / strings into a stable reference string.
 * Returns null when empty.
 */
export function normaliseReferenceDate(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) {
      const mm = String(parsed.m).padStart(2, "0");
      const dd = String(parsed.d).padStart(2, "0");
      return `${parsed.y}-${mm}-${dd}`;
    }
  }
  const text = normaliseText(value);
  return text || null;
}

function assertSupportedFile(file: File): void {
  const name = file.name.toLowerCase();
  if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) {
    throw new CanalDeVenteParseError(
      "Wrong format. Please select a Canal de Vente Excel file (.xls or .xlsx)."
    );
  }
  if (!file.size) {
    throw new CanalDeVenteParseError("The selected file is empty or unreadable.");
  }
}

/**
 * Map header row to required column indexes, or null if any required column is missing.
 */
export function tryMapRequiredColumns(
  headerRow: unknown[]
): Record<CanalRequiredColumn, number> | null {
  const indexByName = new Map<string, number>();
  headerRow.forEach((cell, idx) => {
    const key = normaliseHeader(cell);
    if (key && !indexByName.has(key)) indexByName.set(key, idx);
  });

  const result = {} as Record<CanalRequiredColumn, number>;
  for (const col of CANAL_REQUIRED_COLUMNS) {
    const idx = indexByName.get(col);
    if (idx == null) return null;
    result[col] = idx;
  }
  return result;
}

/**
 * Map header row to required column indexes.
 * Throws CanalDeVenteParseError when any required column is missing.
 */
export function mapRequiredColumns(
  headerRow: unknown[]
): Record<CanalRequiredColumn, number> {
  const indexByName = new Map<string, number>();
  headerRow.forEach((cell, idx) => {
    const key = normaliseHeader(cell);
    if (key && !indexByName.has(key)) indexByName.set(key, idx);
  });

  const missing: string[] = [];
  const result = {} as Record<CanalRequiredColumn, number>;
  for (const col of CANAL_REQUIRED_COLUMNS) {
    const idx = indexByName.get(col);
    if (idx == null) missing.push(col);
    else result[col] = idx;
  }
  if (missing.length) {
    throw new CanalDeVenteParseError(
      `Missing required column(s): ${missing.join(", ")}. ` +
        `Expected: ${CANAL_REQUIRED_COLUMNS.join(", ")}.`
    );
  }
  return result;
}

/**
 * Scan the first `maxScan` worksheet rows and return the first row that contains
 * all required Canal de Vente headers (Firstmag exports often place titles above).
 */
export function findCanalHeaderRow(
  matrix: unknown[][],
  maxScan = 20
): { headerIndex: number; columns: Record<CanalRequiredColumn, number> } {
  const limit = Math.min(maxScan, matrix.length);
  for (let i = 0; i < limit; i++) {
    const mapped = tryMapRequiredColumns(matrix[i] ?? []);
    if (mapped) {
      return { headerIndex: i, columns: mapped };
    }
  }
  throw new CanalDeVenteParseError(
    `Could not find the header row in the first ${maxScan} rows. ` +
      `Expected columns: ${CANAL_REQUIRED_COLUMNS.join(", ")}.`
  );
}

export interface CanalDeVenteParseResult {
  /** Valid rows ready for persistence planning. */
  rows: CanalDeVenteParsedRow[];
  /** Soft issues (skipped rows, in-file duplicates). */
  warnings: string[];
  /** Rows skipped (blank / invalid). */
  rowsSkipped: number;
  /** Duplicate client codes after first occurrence in file. */
  duplicateClientCodes: number;
  /** Duplicate tickets after first occurrence in file (same client). */
  duplicateTickets: number;
  /** Total non-header rows inspected. */
  rowsRead: number;
}

/**
 * Read and validate a Canal de Vente workbook.
 * Does not write to Firestore. Throws on fatal validation errors.
 */
export async function parseCanalDeVenteFile(
  file: File
): Promise<CanalDeVenteParseResult> {
  assertSupportedFile(file);

  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new CanalDeVenteParseError(
      "Could not read the file. Please try again or export a new Excel file."
    );
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  } catch {
    throw new CanalDeVenteParseError(
      "Unreadable workbook. The file may be corrupt or not a valid Excel document."
    );
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new CanalDeVenteParseError("The workbook has no sheets.");
  }
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<(string | number | Date | null)[]>(
    sheet,
    { header: 1, defval: "", raw: true }
  ) as unknown[][];

  if (!matrix.length) {
    throw new CanalDeVenteParseError("The sheet is empty.");
  }

  const { headerIndex, columns: col } = findCanalHeaderRow(matrix, 20);

  const rows: CanalDeVenteParsedRow[] = [];
  const warnings: string[] = [];
  let rowsSkipped = 0;
  let duplicateClientCodes = 0;
  let duplicateTickets = 0;
  const seenClientCodes = new Map<string, number>();
  const seenTickets = new Map<string, { clientCode: string; rowNumber: number }>();

  for (let i = headerIndex + 1; i < matrix.length; i++) {
    const line = matrix[i] ?? [];
    const rowNumber = i + 1;
    const clientCode = normaliseText(line[col.CODE]);
    const customerName = normaliseText(line[col.NOM]);
    const salesperson = normaliseText(line[col.CANAL_DE_VENTE]);
    const category = normaliseText(line[col.CAT_CLIENT]);
    const referenceDate = normaliseReferenceDate(line[col.DATE]);
    const ticket = normaliseText(line[col.TICKET]);

    const allBlank =
      !clientCode &&
      !customerName &&
      !salesperson &&
      !category &&
      !referenceDate &&
      !ticket;
    if (allBlank) {
      rowsSkipped += 1;
      continue;
    }

    if (!clientCode) {
      rowsSkipped += 1;
      warnings.push(`Row ${rowNumber}: blank Client Code (CODE) — skipped.`);
      continue;
    }
    if (!customerName) {
      rowsSkipped += 1;
      warnings.push(`Row ${rowNumber}: blank Customer Name (NOM) — skipped.`);
      continue;
    }

    const prevClientRow = seenClientCodes.get(clientCode);
    if (prevClientRow != null) {
      duplicateClientCodes += 1;
      warnings.push(
        `Row ${rowNumber}: duplicate Client Code "${clientCode}" (also row ${prevClientRow}) — later row wins for customer fields.`
      );
    }
    seenClientCodes.set(clientCode, rowNumber);

    let ticketForRow = ticket;
    if (ticket) {
      const prevTicket = seenTickets.get(ticket);
      if (prevTicket) {
        if (prevTicket.clientCode !== clientCode) {
          throw new CanalDeVenteParseError(
            `Duplicate Ticket "${ticket}" with different Client Codes ` +
              `("${prevTicket.clientCode}" on row ${prevTicket.rowNumber} vs "${clientCode}" on row ${rowNumber}). ` +
              `Import stopped; nothing was saved.`
          );
        }
        duplicateTickets += 1;
        warnings.push(
          `Row ${rowNumber}: duplicate Ticket "${ticket}" — customer fields still applied; ticket already recorded.`
        );
        ticketForRow = "";
      } else {
        seenTickets.set(ticket, { clientCode, rowNumber });
      }
    }

    rows.push({
      rowNumber,
      clientCode,
      customerName,
      salesperson,
      category,
      referenceDate,
      ticket: ticketForRow,
    });
  }

  return {
    rows,
    warnings,
    rowsSkipped,
    duplicateClientCodes,
    duplicateTickets,
    rowsRead: Math.max(0, matrix.length - headerIndex - 1),
  };
}
