/**
 * Relevé Compte synchronization engine (Sprint 4 / 4.1).
 *
 * Invoice Number is the unique key (Firestore doc id = safe invoice number).
 * Sync is NOT append-only:
 * - Missing → create (Outstanding or Pending Customer)
 * - Existing open → skip (no duplicate)
 * - Existing Settled present in file → reopen
 * - Open missing from file → Settled (never delete)
 *
 * Audit: unique Import Batch ID on every sync; invoices store
 * importBatchId + lastImportedAt + lastUpdated; history in cc_importHistory.
 *
 * Writes: cc_invoices + cc_importHistory only.
 * Does NOT modify Canal, matching, pending-customer workflow, or customer master.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "../services/collections";
import type { InvoiceStatus } from "../types";
import type {
  ReleveCompteMatchRow,
  ReleveCompteParsedRow,
  ReleveManualResolution,
} from "../types/releveCompteImport";
import { toSafeDocId } from "./canalDeVentePersist";
import { applyManualResolutions } from "./releveCompteManualResolution";

const BATCH_LIMIT = 400;

export type ReleveSyncInvoiceInput = {
  invoiceNumber: string;
  clientCode: string | null;
  customerName: string;
  amount: number;
  documentType: string;
  invoiceDate: string | null;
  dueDate: string | null;
  /** Initial / reopen status for this candidate. */
  status: Extract<InvoiceStatus, "Outstanding" | "Pending Customer">;
};

export type ReleveSyncOp =
  | {
      kind: "create";
      id: string;
      data: DocumentData;
    }
  | {
      kind: "status";
      id: string;
      previous: DocumentData;
      data: DocumentData;
      action: "settle" | "reopen";
    };

export interface ReleveSyncPlan {
  importBatchId: string;
  fileName: string;
  rowsRead: number;
  importedBy: string;
  importTimestamp: string;
  /** False when compare found nothing to create/settle/reopen — no writes. */
  hasDatabaseChanges: boolean;
  ops: ReleveSyncOp[];
  automaticMatches: number;
  invoicesCreated: number;
  invoicesSkipped: number;
  invoicesSettled: number;
  invoicesReopened: number;
  pendingCustomersCreated: number;
  manualMatches: number;
  historyId: string;
  historyData: DocumentData;
}

export function releveSyncInvoiceDocId(invoiceNumber: string): string {
  return toSafeDocId(invoiceNumber.trim());
}

/** Format YYYYMMDD-HHmmss (e.g. 20260730-154512). */
export function formatReleveBatchIdBase(at: Date = new Date()): string {
  const y = at.getFullYear();
  const mo = String(at.getMonth() + 1).padStart(2, "0");
  const d = String(at.getDate()).padStart(2, "0");
  const hh = String(at.getHours()).padStart(2, "0");
  const mm = String(at.getMinutes()).padStart(2, "0");
  const ss = String(at.getSeconds()).padStart(2, "0");
  return `${y}${mo}${d}-${hh}${mm}${ss}`;
}

/**
 * Allocate a unique Import Batch ID.
 * Prefer YYYYMMDD-HHmmss; on collision append -001, -002, …
 */
export async function allocateReleveImportBatchId(
  at: Date = new Date()
): Promise<string> {
  const base = formatReleveBatchIdBase(at);
  let candidate = base;
  let n = 0;
  for (;;) {
    const snap = await getDoc(
      doc(
        db,
        CREDIT_CONTROL_COLLECTIONS.importHistory,
        toSafeDocId(candidate)
      )
    );
    if (!snap.exists()) return candidate;
    n += 1;
    candidate = `${base}-${String(n).padStart(3, "0")}`;
    if (n > 999) {
      return `${base}-${Date.now().toString(36)}`;
    }
  }
}

function readStatus(data: DocumentData | undefined): InvoiceStatus {
  const s = data && typeof data.status === "string" ? data.status : "";
  if (s === "Settled") return "Settled";
  if (s === "Pending Customer") return "Pending Customer";
  return "Outstanding";
}

function isOpenStatus(status: InvoiceStatus): boolean {
  return status === "Outstanding" || status === "Pending Customer";
}

function readInvoiceNumber(data: DocumentData, fallbackId: string): string {
  if (typeof data.invoiceNumber === "string" && data.invoiceNumber.trim()) {
    return data.invoiceNumber.trim();
  }
  try {
    return decodeURIComponent(fallbackId.replace(/_/g, "%"));
  } catch {
    return fallbackId;
  }
}

/**
 * Build sync inputs from session-resolved preview rows + parse rows.
 * Only matched / manually resolved / pending invoices are created when new.
 * Presence for settle/reopen uses every invoice number in the Relevé file.
 */
export function buildReleveSyncInputs(
  parsedRows: ReleveCompteParsedRow[],
  matchRows: ReleveCompteMatchRow[],
  resolutions: ReadonlyMap<string, ReleveManualResolution>
): {
  presentInvoiceNumbers: Set<string>;
  createCandidates: ReleveSyncInvoiceInput[];
  automaticMatches: number;
  pendingCustomersCreated: number;
  manualMatches: number;
  remainingUnmatched: number;
} {
  const parsedByInvoice = new Map<string, ReleveCompteParsedRow>();
  const presentInvoiceNumbers = new Set<string>();
  for (const row of parsedRows) {
    const inv = row.invoiceNumber.trim();
    if (!inv) continue;
    presentInvoiceNumbers.add(inv);
    parsedByInvoice.set(inv, row);
  }

  const session = applyManualResolutions(
    {
      fileName: "",
      rowsRead: parsedRows.length,
      invoicesMatched: 0,
      invoicesUnmatched: 0,
      uniqueCustomers: 0,
      duplicateInvoices: 0,
      readyToImport: 0,
      skipped: 0,
      matchPercentage: 0,
      topUnmatchedReasons: [],
      matchRows,
      unmatchedRows: [],
      errors: [],
    },
    resolutions
  );

  const createCandidates: ReleveSyncInvoiceInput[] = [];
  let automaticMatches = 0;
  for (const row of session.matchRows) {
    if (row.matchStatus === "matched") automaticMatches += 1;
    if (
      row.matchStatus !== "matched" &&
      row.matchStatus !== "resolved_manually" &&
      row.matchStatus !== "pending_customer"
    ) {
      continue;
    }
    const parsed = parsedByInvoice.get(row.invoiceNumber.trim());
    const isPending = row.matchStatus === "pending_customer";
    const clientCode = isPending ? null : row.clientCode.trim() || null;
    createCandidates.push({
      invoiceNumber: row.invoiceNumber.trim(),
      clientCode,
      customerName: row.customerName || parsed?.customerName || "",
      amount: Number.isFinite(row.amount)
        ? row.amount
        : (parsed?.outstandingAmount ?? 0),
      documentType: row.documentType || parsed?.documentType || "",
      invoiceDate: parsed?.invoiceDate ?? null,
      dueDate: row.dueDate || parsed?.dueDate || null,
      status: isPending ? "Pending Customer" : "Outstanding",
    });
  }

  let pendingCustomersCreated = 0;
  let manualMatches = 0;
  for (const res of resolutions.values()) {
    if (res.kind === "pending_customer") pendingCustomersCreated += 1;
    else if (res.kind === "existing_customer") manualMatches += 1;
  }

  return {
    presentInvoiceNumbers,
    createCandidates,
    automaticMatches,
    pendingCustomersCreated,
    manualMatches,
    remainingUnmatched: session.remainingUnmatched,
  };
}

function buildHistoryPayload(args: {
  importBatchId: string;
  importTimestamp: string;
  fileName: string;
  rowsRead: number;
  automaticMatches: number;
  manualMatches: number;
  pendingCustomersCreated: number;
  invoicesCreated: number;
  invoicesSkipped: number;
  invoicesSettled: number;
  invoicesReopened: number;
  durationMs: number;
  importedBy: string;
  importStatus: "Success" | "Failed";
}): DocumentData {
  return {
    importBatchId: args.importBatchId,
    batchId: args.importBatchId,
    importTimestamp: args.importTimestamp,
    importDate: args.importTimestamp,
    importedBy: args.importedBy,
    fileName: args.fileName,
    rowsRead: args.rowsRead,
    automaticMatches: args.automaticMatches,
    manualMatches: args.manualMatches,
    pendingCustomers: args.pendingCustomersCreated,
    pendingCustomersCreated: args.pendingCustomersCreated,
    newInvoices: args.invoicesCreated,
    invoicesCreated: args.invoicesCreated,
    existingInvoicesSkipped: args.invoicesSkipped,
    invoicesSkipped: args.invoicesSkipped,
    invoicesSettled: args.invoicesSettled,
    invoicesReopened: args.invoicesReopened,
    durationMs: args.durationMs,
    importStatus: args.importStatus,
    success: args.importStatus === "Success",
  };
}

/**
 * Read current cc_invoices and build a full sync plan (no writes).
 * Throws if Remaining Unmatched > 0.
 */
export async function buildReleveSyncPlan(args: {
  fileName: string;
  rowsRead: number;
  parsedRows: ReleveCompteParsedRow[];
  matchRows: ReleveCompteMatchRow[];
  resolutions: ReadonlyMap<string, ReleveManualResolution>;
  importedBy: string;
}): Promise<ReleveSyncPlan> {
  const {
    presentInvoiceNumbers,
    createCandidates,
    automaticMatches,
    pendingCustomersCreated,
    manualMatches,
    remainingUnmatched,
  } = buildReleveSyncInputs(
    args.parsedRows,
    args.matchRows,
    args.resolutions
  );

  if (remainingUnmatched > 0) {
    throw new Error(
      "Resolve all unmatched invoices before synchronizing."
    );
  }

  const importTimestamp = new Date().toISOString();

  const snap = await getDocs(
    collection(db, CREDIT_CONTROL_COLLECTIONS.invoices)
  );
  const existingByNumber = new Map<
    string,
    { id: string; data: DocumentData }
  >();
  for (const d of snap.docs) {
    const data = d.data();
    const num = readInvoiceNumber(data, d.id);
    existingByNumber.set(num, { id: d.id, data });
  }

  const ops: ReleveSyncOp[] = [];
  let invoicesCreated = 0;
  let invoicesSkipped = 0;
  let invoicesSettled = 0;
  let invoicesReopened = 0;

  const createByNumber = new Map(
    createCandidates.map((c) => [c.invoiceNumber, c])
  );

  // Pass 1 — create / skip / reopen for invoices present in this Relevé
  for (const invoiceNumber of presentInvoiceNumbers) {
    const existing = existingByNumber.get(invoiceNumber);
    const candidate = createByNumber.get(invoiceNumber);

    if (!existing) {
      if (!candidate) continue;
      const id = releveSyncInvoiceDocId(invoiceNumber);
      ops.push({
        kind: "create",
        id,
        data: {
          invoiceNumber: candidate.invoiceNumber,
          clientCode: candidate.clientCode,
          customerName: candidate.customerName,
          amount: candidate.amount,
          documentType: candidate.documentType,
          invoiceDate: candidate.invoiceDate,
          dueDate: candidate.dueDate,
          status: candidate.status,
          createdDate: importTimestamp,
          lastUpdated: importTimestamp,
          lastImportedAt: importTimestamp,
          importBatchId: "", // stamped if writes proceed
        },
      });
      invoicesCreated += 1;
      continue;
    }

    const status = readStatus(existing.data);
    if (status === "Settled") {
      const reopenStatus = candidate?.status ?? "Outstanding";
      ops.push({
        kind: "status",
        id: existing.id,
        previous: { ...existing.data },
        action: "reopen",
        data: {
          ...existing.data,
          status: reopenStatus,
          lastUpdated: importTimestamp,
          lastImportedAt: importTimestamp,
          importBatchId: "",
          ...(candidate
            ? {
                clientCode:
                  candidate.clientCode ?? existing.data.clientCode ?? null,
                customerName:
                  candidate.customerName ||
                  existing.data.customerName ||
                  existing.data.customerReference ||
                  "",
                amount:
                  candidate.amount ??
                  existing.data.amount ??
                  existing.data.outstandingAmount ??
                  0,
                documentType:
                  candidate.documentType || existing.data.documentType || "",
                invoiceDate:
                  candidate.invoiceDate ?? existing.data.invoiceDate ?? null,
                dueDate: candidate.dueDate ?? existing.data.dueDate ?? null,
              }
            : {}),
        },
      });
      invoicesReopened += 1;
    } else if (isOpenStatus(status)) {
      invoicesSkipped += 1;
    }
  }

  // Pass 2 — settle open invoices absent from this Relevé
  for (const [invoiceNumber, existing] of existingByNumber) {
    if (presentInvoiceNumbers.has(invoiceNumber)) continue;
    if (!isOpenStatus(readStatus(existing.data))) continue;
    ops.push({
      kind: "status",
      id: existing.id,
      previous: { ...existing.data },
      action: "settle",
      data: {
        ...existing.data,
        status: "Settled" satisfies InvoiceStatus,
        lastUpdated: importTimestamp,
        lastImportedAt: importTimestamp,
        importBatchId: "",
      },
    });
    invoicesSettled += 1;
  }

  const hasDatabaseChanges = ops.length > 0;

  // Idempotent: identical Relevé already applied — no writes, no history.
  if (!hasDatabaseChanges) {
    return {
      importBatchId: "",
      fileName: args.fileName,
      rowsRead: args.rowsRead,
      importedBy: args.importedBy,
      importTimestamp,
      hasDatabaseChanges: false,
      ops: [],
      automaticMatches,
      invoicesCreated: 0,
      invoicesSkipped,
      invoicesSettled: 0,
      invoicesReopened: 0,
      pendingCustomersCreated,
      manualMatches,
      historyId: "",
      historyData: {},
    };
  }

  const importBatchId = await allocateReleveImportBatchId(new Date());
  for (const op of ops) {
    op.data.importBatchId = importBatchId;
  }

  const historyId = toSafeDocId(importBatchId);
  const historyData = buildHistoryPayload({
    importBatchId,
    importTimestamp,
    fileName: args.fileName,
    rowsRead: args.rowsRead,
    automaticMatches,
    manualMatches,
    pendingCustomersCreated,
    invoicesCreated,
    invoicesSkipped,
    invoicesSettled,
    invoicesReopened,
    durationMs: 0,
    importedBy: args.importedBy,
    importStatus: "Success",
  });

  return {
    importBatchId,
    fileName: args.fileName,
    rowsRead: args.rowsRead,
    importedBy: args.importedBy,
    importTimestamp,
    hasDatabaseChanges: true,
    ops,
    automaticMatches,
    invoicesCreated,
    invoicesSkipped,
    invoicesSettled,
    invoicesReopened,
    pendingCustomersCreated,
    manualMatches,
    historyId,
    historyData,
  };
}

async function commitBatches(
  ops: Array<{ ref: ReturnType<typeof doc>; data: DocumentData; merge: boolean }>
): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + BATCH_LIMIT);
    for (const op of slice) {
      if (op.merge) batch.set(op.ref, op.data, { merge: true });
      else batch.set(op.ref, op.data);
    }
    await batch.commit();
  }
}

/**
 * Rollback sync invoice writes using previous snapshots.
 * New creates are deleted; status changes restore previous documents.
 */
export async function rollbackReleveSyncPlan(
  plan: ReleveSyncPlan
): Promise<void> {
  for (let i = 0; i < plan.ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    const slice = plan.ops.slice(i, i + BATCH_LIMIT);
    for (const op of slice) {
      const ref = doc(db, CREDIT_CONTROL_COLLECTIONS.invoices, op.id);
      if (op.kind === "create") {
        batch.delete(ref);
      } else {
        batch.set(ref, op.previous);
      }
    }
    try {
      await batch.commit();
    } catch (e) {
      console.error("Relevé sync rollback batch failed", e);
    }
  }

  try {
    const batch = writeBatch(db);
    batch.delete(
      doc(db, CREDIT_CONTROL_COLLECTIONS.importHistory, plan.historyId)
    );
    await batch.commit();
  } catch (e) {
    console.error("Relevé sync history rollback failed", e);
  }
}

/**
 * Apply sync plan (invoices + Success history).
 * Idempotent no-op when hasDatabaseChanges is false — zero writes.
 * On failure, roll back invoices and any partial history.
 */
export async function commitReleveSyncPlan(
  plan: ReleveSyncPlan,
  durationMs: number
): Promise<void> {
  if (!plan.hasDatabaseChanges || plan.ops.length === 0) {
    return;
  }

  const invoiceOps = plan.ops.map((op) => ({
    ref: doc(db, CREDIT_CONTROL_COLLECTIONS.invoices, op.id),
    data: op.data,
    merge: op.kind === "status",
  }));

  const historyOp = {
    ref: doc(db, CREDIT_CONTROL_COLLECTIONS.importHistory, plan.historyId),
    data: {
      ...plan.historyData,
      durationMs,
      importStatus: "Success",
      success: true,
    },
    merge: false,
  };

  try {
    await commitBatches(invoiceOps);
    await commitBatches([historyOp]);
  } catch (err) {
    await rollbackReleveSyncPlan(plan);
    throw err;
  }
}

/**
 * After a failed sync (invoices rolled back), write a Failed audit row only.
 * Does not touch invoices.
 */
export async function writeFailedReleveImportHistory(args: {
  plan: ReleveSyncPlan | null;
  fileName: string;
  rowsRead: number;
  importedBy: string;
  durationMs: number;
  errorMessage: string;
  automaticMatches?: number;
  manualMatches?: number;
  pendingCustomersCreated?: number;
}): Promise<string> {
  const at = new Date();
  const importTimestamp = at.toISOString();
  const importBatchId =
    args.plan?.importBatchId ?? (await allocateReleveImportBatchId(at));
  const historyId = toSafeDocId(`${importBatchId}-failed`);
  const data = buildHistoryPayload({
    importBatchId,
    importTimestamp,
    fileName: args.fileName,
    rowsRead: args.rowsRead,
    automaticMatches: args.plan?.automaticMatches ?? args.automaticMatches ?? 0,
    manualMatches: args.plan?.manualMatches ?? args.manualMatches ?? 0,
    pendingCustomersCreated:
      args.plan?.pendingCustomersCreated ?? args.pendingCustomersCreated ?? 0,
    invoicesCreated: 0,
    invoicesSkipped: 0,
    invoicesSettled: 0,
    invoicesReopened: 0,
    durationMs: args.durationMs,
    importedBy: args.importedBy,
    importStatus: "Failed",
  });
  data.errorMessage = args.errorMessage;

  const batch = writeBatch(db);
  batch.set(
    doc(db, CREDIT_CONTROL_COLLECTIONS.importHistory, historyId),
    data
  );
  await batch.commit();
  return importBatchId;
}
