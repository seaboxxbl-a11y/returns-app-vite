/**
 * Credit Control — import orchestration.
 * Canal de Vente + Relevé Compte: preview → confirm → commit.
 * No invoice matching engine / dashboards in this sprint.
 */

import { auth } from "../../firebase/firebaseConfig";
import type {
  CanalDeVenteImportPreview,
  CanalDeVenteImportSummary,
} from "../types/canalDeVenteImport";
import type {
  ReleveCompteImportPreview,
  ReleveCompteImportSummary,
} from "../types/releveCompteImport";
import {
  CanalDeVenteParseError,
  parseCanalDeVenteFile,
} from "../utils/canalDeVenteParse";
import {
  buildCanalPersistPlan,
  commitCanalPersistPlan,
  type CanalPersistPlan,
} from "../utils/canalDeVentePersist";
import { appendCanalDeVenteImportHistory } from "../utils/canalImportHistory";
import { setCanalDeVenteImportStatus } from "../utils/canalImportStatus";
import {
  ReleveCompteParseError,
  parseReleveCompteFile,
} from "../utils/releveCompteParse";
import { buildReleveMatchPreview } from "../utils/releveCompteMatchPreview";
import {
  buildReleveSyncPlan,
  commitReleveSyncPlan,
  writeFailedReleveImportHistory,
} from "../utils/releveCompteSync";
import type {
  ReleveCompteParsedRow,
  ReleveManualResolution,
} from "../types/releveCompteImport";
import { publishReleveSyncPlatformEvents } from "../../platform/services/creditControlPublisher";

function emptySummary(
  partial: Partial<CanalDeVenteImportSummary> &
    Pick<CanalDeVenteImportSummary, "title" | "success" | "durationMs">
): CanalDeVenteImportSummary {
  return {
    rowsRead: 0,
    rowsImported: 0,
    newCustomers: 0,
    updatedCustomers: 0,
    duplicateClientCodes: 0,
    duplicateTickets: 0,
    rowsSkipped: 0,
    errors: [],
    ...partial,
  };
}

function currentImportUser(): string {
  const u = auth.currentUser;
  if (!u) return "unknown";
  return (u.email || u.displayName || u.uid || "unknown").trim() || "unknown";
}

/**
 * In-memory prepared Canal import (after preview, before confirm).
 * Opaque to the UI except via preview fields.
 */
export interface PreparedCanalDeVenteImport {
  fileName: string;
  preview: CanalDeVenteImportPreview;
  plan: CanalPersistPlan;
  /** Counts from parse (for summary / history). */
  rowsRead: number;
  rowsImported: number;
  rowsSkipped: number;
  duplicateClientCodes: number;
  duplicateTickets: number;
  parseWarnings: string[];
}

/**
 * Parse + plan Canal de Vente import. Performs Firestore reads for planning only.
 * Does NOT write. Caller must show preview and call confirmCanalDeVenteImport.
 */
export async function prepareCanalDeVenteImport(
  file: File
): Promise<
  | { ok: true; prepared: PreparedCanalDeVenteImport }
  | { ok: false; summary: CanalDeVenteImportSummary }
> {
  const started = Date.now();

  if (!file) {
    return {
      ok: false,
      summary: emptySummary({
        title: "Canal de Vente Import Failed",
        success: false,
        errors: ["No file selected."],
        durationMs: Date.now() - started,
      }),
    };
  }

  try {
    const parsed = await parseCanalDeVenteFile(file);

    if (!parsed.rows.length) {
      return {
        ok: false,
        summary: emptySummary({
          title: "Canal de Vente Import Failed",
          success: false,
          rowsRead: parsed.rowsRead,
          rowsSkipped: parsed.rowsSkipped,
          duplicateClientCodes: parsed.duplicateClientCodes,
          duplicateTickets: parsed.duplicateTickets,
          errors: [
            ...parsed.warnings,
            "No valid rows to import. Check CODE and NOM columns.",
          ],
          durationMs: Date.now() - started,
        }),
      };
    }

    const plan = await buildCanalPersistPlan(parsed.rows);

    const preview: CanalDeVenteImportPreview = {
      fileName: file.name,
      totalRows: parsed.rowsRead,
      validRows: parsed.rows.length,
      invalidRows: parsed.rowsSkipped,
      customersToCreate: plan.newCustomers,
      customersToUpdate: plan.updatedCustomers,
      duplicateClientCodes: parsed.duplicateClientCodes,
      duplicateInvoiceNumbers: parsed.duplicateTickets,
      errors: parsed.warnings,
      ticketsToStore: plan.tickets.length,
    };

    return {
      ok: true,
      prepared: {
        fileName: file.name,
        preview,
        plan,
        rowsRead: parsed.rowsRead,
        rowsImported: parsed.rows.length,
        rowsSkipped: parsed.rowsSkipped,
        duplicateClientCodes: parsed.duplicateClientCodes,
        duplicateTickets: parsed.duplicateTickets,
        parseWarnings: parsed.warnings,
      },
    };
  } catch (err) {
    const message =
      err instanceof CanalDeVenteParseError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Unexpected error while preparing Canal de Vente import.";

    return {
      ok: false,
      summary: emptySummary({
        title: "Canal de Vente Import Failed",
        success: false,
        errors: [message],
        durationMs: Date.now() - started,
      }),
    };
  }
}

/**
 * Commit a previously prepared Canal de Vente import (after user confirmation).
 * Writes ReferenceCustomer (once per client code) + InvoiceClientLink per ticket.
 */
export async function confirmCanalDeVenteImport(
  prepared: PreparedCanalDeVenteImport
): Promise<CanalDeVenteImportSummary> {
  const started = Date.now();

  try {
    await commitCanalPersistPlan(prepared.plan);

    const durationMs = Date.now() - started;
    const summary: CanalDeVenteImportSummary = {
      title: "Canal de Vente Imported Successfully",
      success: true,
      rowsRead: prepared.rowsRead,
      rowsImported: prepared.rowsImported,
      newCustomers: prepared.plan.newCustomers,
      updatedCustomers: prepared.plan.updatedCustomers,
      duplicateClientCodes: prepared.duplicateClientCodes,
      duplicateTickets: prepared.duplicateTickets,
      rowsSkipped: prepared.rowsSkipped,
      errors: prepared.parseWarnings,
      durationMs,
    };

    setCanalDeVenteImportStatus({
      lastImportAt: Date.now(),
      status: "success",
    });

    appendCanalDeVenteImportHistory({
      importedAt: Date.now(),
      user: currentImportUser(),
      fileName: prepared.fileName,
      totalRows: prepared.rowsRead,
      customersCreated: prepared.plan.newCustomers,
      customersUpdated: prepared.plan.updatedCustomers,
      rowsSkipped: prepared.rowsSkipped,
      errors: prepared.parseWarnings,
      durationMs,
    });

    return summary;
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unexpected error during Canal de Vente import.";

    const summary = emptySummary({
      title: "Canal de Vente Import Failed",
      success: false,
      rowsRead: prepared.rowsRead,
      rowsSkipped: prepared.rowsSkipped,
      duplicateClientCodes: prepared.duplicateClientCodes,
      duplicateTickets: prepared.duplicateTickets,
      errors: [message],
      durationMs: Date.now() - started,
    });

    setCanalDeVenteImportStatus({
      lastImportAt: Date.now(),
      status: "failed",
    });

    return summary;
  }
}

/**
 * @deprecated Prefer prepareCanalDeVenteImport + confirmCanalDeVenteImport (preview flow).
 * Kept for compatibility; still writes immediately (avoid in UI).
 */
export async function importCanalDeVente(
  file: File
): Promise<CanalDeVenteImportSummary> {
  const prepared = await prepareCanalDeVenteImport(file);
  if (!prepared.ok) {
    setCanalDeVenteImportStatus({
      lastImportAt: Date.now(),
      status: "failed",
    });
    return prepared.summary;
  }
  return confirmCanalDeVenteImport(prepared.prepared);
}

/* -------------------------------------------------------------------------- */
/* Relevé de Compte (Sprint 3) — financial records only                       */
/* -------------------------------------------------------------------------- */

function emptyReleveSummary(
  partial: Partial<ReleveCompteImportSummary> &
    Pick<ReleveCompteImportSummary, "title" | "success" | "durationMs">
): ReleveCompteImportSummary {
  return {
    rowsRead: 0,
    automaticMatches: 0,
    invoicesCreated: 0,
    invoicesSkipped: 0,
    invoicesSettled: 0,
    invoicesReopened: 0,
    pendingCustomersCreated: 0,
    manualMatches: 0,
    importBatchId: "",
    timestamp: new Date().toISOString(),
    importedBy: "",
    fileName: "",
    importStatus: "Failed",
    errors: [],
    ...partial,
  };
}

export interface PreparedReleveCompteImport {
  fileName: string;
  preview: ReleveCompteImportPreview;
  /** Parsed statement rows retained for synchronization. */
  parsedRows: ReleveCompteParsedRow[];
  rowsRead: number;
  rowsSkipped: number;
  duplicatesInFile: number;
  parseWarnings: string[];
}

/**
 * Parse + match-preview Relevé Compte.
 * Reads cc_invoiceClientLinks + cc_referenceCustomers only.
 * Does NOT write invoices (writes happen on confirm sync).
 */
export async function prepareReleveCompteImport(
  file: File
): Promise<
  | { ok: true; prepared: PreparedReleveCompteImport }
  | { ok: false; summary: ReleveCompteImportSummary }
> {
  const started = Date.now();

  if (!file) {
    return {
      ok: false,
      summary: emptyReleveSummary({
        title: "Relevé Compte Import Failed",
        success: false,
        errors: ["No file selected."],
        durationMs: Date.now() - started,
      }),
    };
  }

  try {
    const parsed = await parseReleveCompteFile(file);

    if (!parsed.rows.length) {
      return {
        ok: false,
        summary: emptyReleveSummary({
          title: "Relevé Compte Import Failed",
          success: false,
          rowsRead: parsed.rowsRead,
          fileName: file.name,
          errors: [
            ...parsed.warnings,
            "No valid rows to import. Check N°Facture / Montant columns.",
          ],
          durationMs: Date.now() - started,
        }),
      };
    }

    const match = await buildReleveMatchPreview(parsed.rows, {
      skippedFromParse: parsed.rowsSkipped,
      duplicatesInFile: parsed.duplicatesInFile,
    });

    const preview: ReleveCompteImportPreview = {
      fileName: file.name,
      rowsRead: parsed.rowsRead,
      invoicesMatched: match.invoicesMatched,
      invoicesUnmatched: match.invoicesUnmatched,
      uniqueCustomers: match.uniqueCustomers,
      duplicateInvoices: match.duplicateInvoices,
      readyToImport: match.readyToImport,
      skipped: match.skipped,
      matchPercentage: match.matchPercentage,
      topUnmatchedReasons: match.topUnmatchedReasons,
      matchRows: match.rows,
      unmatchedRows: match.unmatchedRows,
      errors: parsed.warnings,
    };

    return {
      ok: true,
      prepared: {
        fileName: file.name,
        preview,
        parsedRows: parsed.rows,
        rowsRead: parsed.rowsRead,
        rowsSkipped: parsed.rowsSkipped,
        duplicatesInFile: parsed.duplicatesInFile,
        parseWarnings: parsed.warnings,
      },
    };
  } catch (err) {
    const message =
      err instanceof ReleveCompteParseError
        ? err.message
        : err instanceof Error
          ? err.message
          : "Unexpected error while preparing Relevé Compte import.";

    return {
      ok: false,
      summary: emptyReleveSummary({
        title: "Relevé Compte Import Failed",
        success: false,
        fileName: file.name,
        errors: [message],
        durationMs: Date.now() - started,
      }),
    };
  }
}

/**
 * Run Relevé synchronization (Sprint 4 / 4.1): create / skip / settle / reopen.
 * Accepts session manual + pending resolutions. Does not change pending workflow.
 * Requires zero remaining unmatched invoices.
 */
export async function confirmReleveCompteImport(
  prepared: PreparedReleveCompteImport,
  resolutions: ReadonlyMap<string, ReleveManualResolution> = new Map()
): Promise<ReleveCompteImportSummary> {
  const started = Date.now();
  const importedBy = currentImportUser();
  let plan: Awaited<ReturnType<typeof buildReleveSyncPlan>> | null = null;

  try {
    plan = await buildReleveSyncPlan({
      fileName: prepared.fileName,
      rowsRead: prepared.rowsRead,
      parsedRows: prepared.parsedRows,
      matchRows: prepared.preview.matchRows,
      resolutions,
      importedBy,
    });

    const durationMs = Date.now() - started;

    if (!plan.hasDatabaseChanges) {
      return {
        title: "Database already synchronized",
        success: true,
        rowsRead: prepared.rowsRead,
        automaticMatches: plan.automaticMatches,
        invoicesCreated: 0,
        invoicesSkipped: plan.invoicesSkipped,
        invoicesSettled: 0,
        invoicesReopened: 0,
        pendingCustomersCreated: plan.pendingCustomersCreated,
        manualMatches: plan.manualMatches,
        importBatchId: "",
        timestamp: plan.importTimestamp,
        importedBy,
        fileName: prepared.fileName,
        importStatus: "AlreadySynchronized",
        alreadySynchronized: true,
        errors: [
          "No changes detected. Database already synchronized.",
          ...prepared.parseWarnings,
        ],
        durationMs: Date.now() - started,
      };
    }

    await commitReleveSyncPlan(plan, durationMs);

    try {
      publishReleveSyncPlatformEvents({
        importedBy: plan.importedBy,
        importBatchId: plan.importBatchId,
        invoicesCreated: plan.invoicesCreated,
        invoicesSettled: plan.invoicesSettled,
        invoicesReopened: plan.invoicesReopened,
        ops: plan.ops.map((op) => ({
          kind: op.kind,
          action: op.kind === "status" ? op.action : undefined,
          data: op.data as Record<string, unknown>,
          previous:
            op.kind === "status"
              ? (op.previous as Record<string, unknown>)
              : undefined,
        })),
      });
    } catch {
      // Platform fan-out is best-effort; sync result is already committed.
    }

    const timestamp = plan.importTimestamp;
    return {
      title: "Relevé Compte Synchronized Successfully",
      success: true,
      rowsRead: prepared.rowsRead,
      automaticMatches: plan.automaticMatches,
      invoicesCreated: plan.invoicesCreated,
      invoicesSkipped: plan.invoicesSkipped,
      invoicesSettled: plan.invoicesSettled,
      invoicesReopened: plan.invoicesReopened,
      pendingCustomersCreated: plan.pendingCustomersCreated,
      manualMatches: plan.manualMatches,
      importBatchId: plan.importBatchId,
      timestamp,
      importedBy,
      fileName: prepared.fileName,
      importStatus: "Success",
      alreadySynchronized: false,
      errors: prepared.parseWarnings,
      durationMs: Date.now() - started,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unexpected error during Relevé Compte synchronization.";

    let importBatchId = plan?.importBatchId ?? "";
    try {
      importBatchId = await writeFailedReleveImportHistory({
        plan,
        fileName: prepared.fileName,
        rowsRead: prepared.rowsRead,
        importedBy,
        durationMs: Date.now() - started,
        errorMessage: message,
      });
    } catch {
      // Audit write is best-effort after rollback.
    }

    return emptyReleveSummary({
      title: "Relevé Compte Synchronization Failed",
      success: false,
      rowsRead: prepared.rowsRead,
      automaticMatches: plan?.automaticMatches ?? 0,
      pendingCustomersCreated: plan?.pendingCustomersCreated ?? 0,
      manualMatches: plan?.manualMatches ?? 0,
      importBatchId,
      fileName: prepared.fileName,
      importedBy,
      importStatus: "Failed",
      errors: [message],
      durationMs: Date.now() - started,
    });
  }
}

/**
 * One-shot Relevé sync (prepare + confirm). Prefer prepare/confirm in UI.
 */
export async function importReleveCompte(
  file: File
): Promise<ReleveCompteImportSummary> {
  const prepared = await prepareReleveCompteImport(file);
  if (!prepared.ok) return prepared.summary;
  return confirmReleveCompteImport(prepared.prepared, new Map());
}
