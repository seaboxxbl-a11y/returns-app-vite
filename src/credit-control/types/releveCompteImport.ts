/**
 * Relevé de Compte import — preview / summary / parsed row types.
 * Financial records only; does not change ActiveCustomer master shapes.
 */

/**
 * Aggregate counts after a Relevé Compte synchronization (Sprint 4).
 */
export interface ReleveCompteImportSummary {
  title: string;
  success: boolean;
  rowsRead: number;
  /** Automatic Canal-link matches at sync time. */
  automaticMatches: number;
  /** New invoices created. */
  invoicesCreated: number;
  /** Existing open invoices left unchanged (no duplicate). */
  invoicesSkipped: number;
  /** Open invoices missing from this Relevé → Settled. */
  invoicesSettled: number;
  /** Settled invoices present again → reopened. */
  invoicesReopened: number;
  /** Pending-customer resolutions applied in this session. */
  pendingCustomersCreated: number;
  /** Manual existing-customer resolutions applied in this session. */
  manualMatches: number;
  importBatchId: string;
  /** ISO timestamp when sync finished. */
  timestamp: string;
  importedBy: string;
  fileName: string;
  importStatus: "Success" | "Failed" | "AlreadySynchronized";
  /** True when compare found no create/settle/reopen — zero writes. */
  alreadySynchronized?: boolean;
  errors: string[];
  durationMs: number;

  /** @deprecated Sprint 3 fields retained for older UI branches. */
  rowsImported?: number;
  invoicesUpdated?: number;
  customersMatched?: number;
  customersUnmatched?: number;
  activeCustomersUpserted?: number;
  duplicatesInFile?: number;
  duplicatesExisting?: number;
  rowsSkipped?: number;
}

/** Preview before any Firestore write. */
export interface ReleveCompteImportPreview {
  fileName: string;
  /** Rows Read (data rows under the header). */
  rowsRead: number;
  /** Invoices with Invoice→Client Code→Reference Customer chain. */
  invoicesMatched: number;
  /** Invoices that could not be fully resolved. */
  invoicesUnmatched: number;
  /** Distinct Client Codes among matched invoices. */
  uniqueCustomers: number;
  /** Duplicate invoice keys dropped during parse. */
  duplicateInvoices: number;
  /** Invoices ready to import (same as matched in Sprint 3.2). */
  readyToImport: number;
  /** Rows skipped during parse. */
  skipped: number;
  /** Match rate 0–100. */
  matchPercentage: number;
  /** Ranked unmatched reasons for diagnostics. */
  topUnmatchedReasons: Array<{ reason: string; count: number }>;
  /** Per-invoice match detail for the preview table. */
  matchRows: ReleveCompteMatchRow[];
  /** Unmatched invoices only (sorted by invoice number) for the inspector. */
  unmatchedRows: ReleveCompteMatchRow[];
  errors: string[];
}

/** One row in the Relevé matching preview table. */
export interface ReleveCompteMatchRow {
  rowNumber: number;
  invoiceNumber: string;
  /** Resolved Client Code (empty when unmatched). */
  clientCode: string;
  /** Statement customer name (Nom) — display only. */
  customerName: string;
  /** Document type / Cat. from Relevé. */
  documentType: string;
  /** Due date from Relevé (display string). */
  dueDate: string;
  /** Outstanding / Montant from Relevé. */
  amount: number;
  matchStatus:
    | "matched"
    | "unmatched"
    | "resolved_manually"
    | "pending_customer";
  unmatchedReason: string;
}

/**
 * In-session resolution for an unmatched invoice (Sprint 3.4 / 3.5).
 * Existing-customer assignments are memory-only.
 * Pending-customer upserts a customer-centric cc_pendingCustomers doc (not a master customer).
 */
export type ReleveManualResolution =
  | {
      kind: "existing_customer";
      invoiceNumber: string;
      rowNumber: number;
      referenceCustomerId: string;
      clientCode: string;
      customerName: string;
      prenom: string;
      salesperson: string;
      category: string;
    }
  | {
      kind: "pending_customer";
      invoiceNumber: string;
      rowNumber: number;
      pendingCustomerId: string;
      customerName: string;
      documentType: string;
      amount: number;
      dueDate: string;
    };

/** One normalised Relevé accounting row (in-memory only). */
export interface ReleveCompteParsedRow {
  /** Excel row number (1-based) for messages. */
  rowNumber: number;
  /**
   * Client code when present on the statement.
   * Firstmag Relevé export often omits this — left empty; never inferred from Nom.
   */
  clientCode: string;
  /** Invoice / piece number (N°Facture). */
  invoiceNumber: string;
  /** Document type / category (Cat.). */
  documentType: string;
  /** Invoice date (Date). */
  invoiceDate: string | null;
  /** Due date (Echéance). */
  dueDate: string | null;
  /** Debit amount (from Montant when positive). */
  debit: number;
  /** Credit amount (from Montant when negative). */
  credit: number;
  /** Outstanding amount (Montant). */
  outstandingAmount: number;
  /** Running balance when present. */
  runningBalance: number | null;
  /** Document reference / label when present. */
  documentReference: string;
  /** Currency when present. */
  currency: string;
  /**
   * Customer name (Nom) — display/audit ONLY.
   * Never used for matching.
   */
  customerName: string;
  /** Prenom from statement — display only. */
  prenom: string;
  /** Days overdue from file (Jours), when present. */
  daysOverdueFromFile: number | null;
}
