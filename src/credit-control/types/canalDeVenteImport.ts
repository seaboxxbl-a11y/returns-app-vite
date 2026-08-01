/**
 * Canal de Vente import — result / status / preview types (Sprint 3A / 3A.1).
 * Separate from master-data models; does not change ReferenceCustomer shape.
 */

/** Aggregate counts shown after a Canal de Vente import attempt. */
export interface CanalDeVenteImportSummary {
  /** Human-readable outcome title. */
  title: string;
  /** Whether Firestore was updated successfully. */
  success: boolean;
  /** Total data rows read from the sheet (excluding header). */
  rowsRead: number;
  /** Rows that produced a customer and/or ticket write plan. */
  rowsImported: number;
  /** Reference customers created in this import. */
  newCustomers: number;
  /** Reference customers updated in this import. */
  updatedCustomers: number;
  /** Duplicate client codes encountered within the file (after first occurrence). */
  duplicateClientCodes: number;
  /** Duplicate ticket numbers within the file (same ticket seen again). */
  duplicateTickets: number;
  /** Empty / invalid rows skipped without failing the whole import. */
  rowsSkipped: number;
  /** Fatal or row-level messages for the user. */
  errors: string[];
  /** Wall-clock duration in milliseconds. */
  durationMs: number;
}

/**
 * Preview shown before any Firestore write (Sprint 3A.1).
 * User must confirm before commit.
 */
export interface CanalDeVenteImportPreview {
  /** Selected file name. */
  fileName: string;
  /** Total data rows detected in the sheet. */
  totalRows: number;
  /** Valid rows that will drive the import. */
  validRows: number;
  /** Invalid / blank rows skipped. */
  invalidRows: number;
  /** Reference customers that will be created. */
  customersToCreate: number;
  /** Reference customers that will be updated. */
  customersToUpdate: number;
  /** Duplicate client codes within the file. */
  duplicateClientCodes: number;
  /** Duplicate invoice / ticket numbers within the file. */
  duplicateInvoiceNumbers: number;
  /** Preview notes / soft errors (not always fatal). */
  errors: string[];
  /** InvoiceClientLink ticket writes planned (every distinct ticket). */
  ticketsToStore: number;
}

/** Compact “Import Status” panel state for Canal de Vente. */
export interface CanalDeVenteImportStatus {
  /** Epoch ms of last completed attempt (success or failure). */
  lastImportAt: number;
  /** Last outcome. */
  status: "success" | "failed";
}

/** One successful Canal import audit row (local Import History). */
export interface CanalDeVenteImportHistoryEntry {
  /** Epoch ms when the import finished. */
  importedAt: number;
  /** Logged-in user email or uid at import time. */
  user: string;
  /** Source file name. */
  fileName: string;
  /** Total rows read. */
  totalRows: number;
  /** Customers created. */
  customersCreated: number;
  /** Customers updated. */
  customersUpdated: number;
  /** Rows skipped. */
  rowsSkipped: number;
  /** Error / note messages captured for the run. */
  errors: string[];
  /** Duration in ms. */
  durationMs: number;
}

/** One normalised Canal de Vente row after parsing (in-memory only). */
export interface CanalDeVenteParsedRow {
  /** Excel row number (1-based, including header offset) for error messages. */
  rowNumber: number;
  /** CODE */
  clientCode: string;
  /** NOM */
  customerName: string;
  /** CANAL_DE_VENTE (salesperson) */
  salesperson: string;
  /** CAT_CLIENT */
  category: string;
  /** DATE as ISO date string (yyyy-mm-dd) when parseable, else raw trimmed text. */
  referenceDate: string | null;
  /** TICKET (invoice number reference for Sprint 3C — not matching). */
  ticket: string;
}
