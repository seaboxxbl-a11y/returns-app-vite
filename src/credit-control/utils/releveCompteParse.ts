/**
 * Relevé de Compte Excel parse — Firstmag export structure (Sprint 3.1).
 *
 * Reference file: "RELEVE DE COMPTE … .XLS"
 * Worksheet: "Document"
 * Header row (example): Cat. | N°Facture | Nom | Prénom | Echéance | Date | Jours | Montant
 *
 * No Firestore access. Customer Name (Nom) is never used for matching.
 */

import * as XLSX from "xlsx";
import type { ReleveCompteParsedRow } from "../types/releveCompteImport";
import {
  normaliseHeader,
  normaliseReferenceDate,
  normaliseText,
} from "./canalDeVenteParse";

export class ReleveCompteParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReleveCompteParseError";
  }
}

/** Logical columns resolved from Firstmag (and compatible) headers. */
export type ReleveLogicalColumn =
  | "clientCode"
  | "invoiceNumber"
  | "documentType"
  | "invoiceDate"
  | "dueDate"
  | "amount"
  | "outstandingAmount"
  | "daysOverdue"
  | "prenom"
  | "customerName";

/**
 * Aliases are normalised header keys (accent-stripped) as produced by
 * `normaliseReleveHeader` from the real Firstmag headers.
 *
 * Firstmag reference mapping:
 * - Cat.        → documentType   (CAT)
 * - N°Facture   → invoiceNumber  (N_FACTURE)
 * - Nom         → customerName   (NOM) — display only
 * - Prénom      → prenom         (PRENOM) — display only
 * - Echéance    → dueDate        (ECHEANCE)
 * - Date        → invoiceDate    (DATE)
 * - Jours       → daysOverdue    (JOURS)
 * - Montant     → amount / outstandingAmount (MONTANT)
 *
 * Client Code is absent from the Firstmag Relevé export; left empty by the parser.
 */
const COLUMN_ALIASES: Record<ReleveLogicalColumn, readonly string[]> = {
  clientCode: [
    "CODE",
    "CODE_CLIENT",
    "CODECLIENT",
    "CLIENT_CODE",
    "N_CLIENT",
    "NUM_CLIENT",
    "CODCLI",
  ],
  invoiceNumber: ["N_FACTURE", "NUM_FACTURE", "NO_FACTURE", "FACTURE"],
  documentType: ["CAT", "TYPE", "TYPE_DOC", "TYPE_DOCUMENT"],
  invoiceDate: ["DATE", "DATE_FACTURE", "DATE_PIECE"],
  dueDate: ["ECHEANCE", "DATE_ECHEANCE", "ECH_ANCE"],
  amount: ["MONTANT", "AMOUNT"],
  outstandingAmount: ["SOLDE", "MONTANT", "RESTE", "OUTSTANDING"],
  daysOverdue: ["JOURS", "DAYS", "DAYS_OVERDUE"],
  prenom: ["PRENOM", "PR_NOM"],
  customerName: ["NOM", "CLIENT_NOM", "NAME"],
};

export type ReleveColumnMap = Partial<Record<ReleveLogicalColumn, number>> & {
  invoiceNumber: number;
  amount: number;
};

/**
 * Accent-safe header normalisation for Firstmag labels
 * (e.g. Echéance → ECHEANCE, Prénom → PRENOM, N°Facture → N_FACTURE).
 */
export function normaliseReleveHeader(value: unknown): string {
  const stripped = String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return normaliseHeader(stripped);
}

function buildHeaderIndex(headerRow: unknown[]): Map<string, number> {
  const indexByName = new Map<string, number>();
  headerRow.forEach((cell, idx) => {
    const key = normaliseReleveHeader(cell);
    if (key && !indexByName.has(key)) indexByName.set(key, idx);
  });
  return indexByName;
}

function resolveColumn(
  indexByName: Map<string, number>,
  logical: ReleveLogicalColumn
): number | undefined {
  for (const alias of COLUMN_ALIASES[logical]) {
    const idx = indexByName.get(alias);
    if (idx != null) return idx;
  }
  return undefined;
}

/**
 * Firstmag Relevé header detection:
 * requires N°Facture + Montant (normalised N_FACTURE + MONTANT).
 */
export function tryMapReleveColumns(
  headerRow: unknown[]
): ReleveColumnMap | null {
  const indexByName = buildHeaderIndex(headerRow);
  const invoiceNumber = resolveColumn(indexByName, "invoiceNumber");
  const amount =
    resolveColumn(indexByName, "amount") ??
    resolveColumn(indexByName, "outstandingAmount");
  if (invoiceNumber == null || amount == null) return null;

  const map: ReleveColumnMap = { invoiceNumber, amount };
  (
    [
      "clientCode",
      "documentType",
      "invoiceDate",
      "dueDate",
      "outstandingAmount",
      "daysOverdue",
      "prenom",
      "customerName",
    ] as const
  ).forEach((logical) => {
    const idx = resolveColumn(indexByName, logical);
    if (idx != null) map[logical] = idx;
  });
  if (map.outstandingAmount == null) map.outstandingAmount = amount;
  return map;
}

export function findReleveHeaderRow(
  matrix: unknown[][],
  maxScan = 20
): { headerIndex: number; columns: ReleveColumnMap } {
  const limit = Math.min(maxScan, matrix.length);
  for (let i = 0; i < limit; i++) {
    const row = matrix[i] ?? [];
    const columns = tryMapReleveColumns(row);
    if (columns) return { headerIndex: i, columns };
  }
  throw new ReleveCompteParseError(
    "Could not find Firstmag Relevé headers. Expected a row containing N°Facture and Montant."
  );
}

/** Parse amounts with optional European decimal comma. */
export function parseAmount(value: unknown): number {
  if (value == null || value === "") return 0;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  let text = normaliseText(value);
  if (!text) return 0;
  text = text.replace(/\s/g, "").replace(/€/g, "");
  if (text.includes(",") && text.includes(".")) {
    text = text.replace(/\./g, "").replace(",", ".");
  } else if (text.includes(",")) {
    text = text.replace(",", ".");
  }
  const n = Number(text);
  return Number.isFinite(n) ? n : 0;
}

function parseDays(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.floor(value));
  }
  const n = Number(normaliseText(value));
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.floor(n));
}

function cellAt(row: unknown[], index: number | undefined): unknown {
  if (index == null) return undefined;
  return row[index];
}

function assertSupportedFile(file: File): void {
  const name = file.name.toLowerCase();
  if (!name.endsWith(".xlsx") && !name.endsWith(".xls")) {
    throw new ReleveCompteParseError(
      "Wrong format. Please select a Relevé Compte Excel file (.xls or .xlsx)."
    );
  }
  if (!file.size) {
    throw new ReleveCompteParseError("The selected file is empty or unreadable.");
  }
}

/** Prefer Firstmag sheet name "Document", else first sheet. */
function pickWorksheet(workbook: XLSX.WorkBook): string {
  if (workbook.SheetNames.includes("Document")) return "Document";
  const first = workbook.SheetNames[0];
  if (!first) {
    throw new ReleveCompteParseError("The Excel workbook has no sheets.");
  }
  return first;
}

export interface ReleveCompteParseResult {
  rows: ReleveCompteParsedRow[];
  warnings: string[];
  rowsSkipped: number;
  duplicatesInFile: number;
  rowsRead: number;
  /** Detected worksheet name (for diagnostics). */
  worksheetName: string;
  /** 0-based header row index. */
  headerRowIndex: number;
  /** Resolved column indexes (diagnostics). */
  columnMapping: ReleveColumnMap;
}

/**
 * Parse Firstmag Relevé Compte Excel into normalised accounting rows.
 */
export async function parseReleveCompteFile(
  file: File
): Promise<ReleveCompteParseResult> {
  assertSupportedFile(file);
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheetName = pickWorksheet(workbook);
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: "",
    raw: true,
  }) as unknown[][];

  if (!matrix.length) {
    throw new ReleveCompteParseError("The Excel sheet is empty.");
  }

  const { headerIndex, columns } = findReleveHeaderRow(matrix);
  const warnings: string[] = [];
  const rows: ReleveCompteParsedRow[] = [];
  let rowsSkipped = 0;
  let duplicatesInFile = 0;
  const seenKeys = new Set<string>();

  for (let i = headerIndex + 1; i < matrix.length; i++) {
    const row = matrix[i] ?? [];
    const rowNumber = i + 1;
    const invoiceNumber = normaliseText(cellAt(row, columns.invoiceNumber));
    const clientCode = normaliseText(cellAt(row, columns.clientCode));
    const amount = parseAmount(cellAt(row, columns.amount));
    const outstandingAmount = parseAmount(
      cellAt(
        row,
        columns.outstandingAmount != null
          ? columns.outstandingAmount
          : columns.amount
      )
    );

    const empty =
      !invoiceNumber &&
      !clientCode &&
      !normaliseText(cellAt(row, columns.customerName)) &&
      amount === 0 &&
      outstandingAmount === 0;

    if (empty) {
      rowsSkipped += 1;
      continue;
    }

    // Firstmag Relevé: N°Facture is required; Client Code is often absent.
    if (!invoiceNumber) {
      rowsSkipped += 1;
      warnings.push(`Row ${rowNumber}: skipped (N°Facture is required).`);
      continue;
    }

    const documentType = normaliseText(cellAt(row, columns.documentType));
    const dupKey = `${clientCode}\u0000${invoiceNumber}\u0000${documentType}`;
    if (seenKeys.has(dupKey)) {
      duplicatesInFile += 1;
      rowsSkipped += 1;
      continue;
    }
    seenKeys.add(dupKey);

    const daysFromFile = parseDays(cellAt(row, columns.daysOverdue));

    rows.push({
      rowNumber,
      clientCode,
      invoiceNumber,
      documentType,
      invoiceDate: normaliseReferenceDate(cellAt(row, columns.invoiceDate)),
      dueDate: normaliseReferenceDate(cellAt(row, columns.dueDate)),
      debit: amount > 0 ? amount : 0,
      credit: amount < 0 ? Math.abs(amount) : 0,
      outstandingAmount:
        columns.outstandingAmount != null ? outstandingAmount : amount,
      runningBalance: null,
      documentReference: "",
      currency: "",
      customerName: normaliseText(cellAt(row, columns.customerName)),
      prenom: normaliseText(cellAt(row, columns.prenom)),
      daysOverdueFromFile: daysFromFile,
    });
  }

  const rowsRead = Math.max(0, matrix.length - headerIndex - 1);
  return {
    rows,
    warnings,
    rowsSkipped,
    duplicatesInFile,
    rowsRead,
    worksheetName: sheetName,
    headerRowIndex: headerIndex,
    columnMapping: columns,
  };
}
