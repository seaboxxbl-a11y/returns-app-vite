/**
 * Canal de Vente Firestore persistence with rollback (Sprint 3A).
 *
 * Writes only:
 * - ReferenceCustomer (cc_referenceCustomers)
 * - InvoiceClientLink ticket references (cc_invoiceClientLinks) for Sprint 3C
 *
 * Does NOT create ActiveCustomer, Relevé invoices, comments, or run matching.
 */

import {
  doc,
  getDoc,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { auth, db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "../services/collections";
import type { InvoiceClientLink, ReferenceCustomer } from "../types";
import type { CanalDeVenteParsedRow } from "../types/canalDeVenteImport";

const BATCH_LIMIT = 400;

/** TEMP: ensure only the first failing Firestore op is captured once. */
let firstRuntimeFailureCaptured = false;

/**
 * TEMP RUNTIME FAILURE CAPTURE — logs exact exception details; no behaviour change.
 */
function captureFirstRuntimeFirestoreFailure(
  err: unknown,
  ctx: {
    collection: string;
    documentPath: string;
    operation: string;
    firestoreCall: string;
    sourceFile: string;
    originatingCallLine: number;
    catchLine: number;
  }
): void {
  if (firstRuntimeFailureCaptured) return;
  firstRuntimeFailureCaptured = true;

  const { code, message } = firestoreErrorFields(err);
  const originalStack =
    err instanceof Error && typeof err.stack === "string"
      ? err.stack
      : "(no stack on thrown value)";
  const catchSiteStack = new Error(
    "capture site (canalDeVentePersist catch)"
  ).stack;

  console.error("========== [RUNTIME FAILURE CAPTURE] FIRST FAILING FIRESTORE OP ==========");
  console.error("firebaseErrorCode:", code);
  console.error("firebaseErrorMessage:", message);
  console.error("collection:", ctx.collection);
  console.error("documentPath:", ctx.documentPath);
  console.error("operation:", ctx.operation);
  console.error("firestoreCallThatProducedError:", ctx.firestoreCall);
  console.error(
    "originatingCallLine:",
    `${ctx.sourceFile}:${ctx.originatingCallLine}`
  );
  console.error("catchLine:", `${ctx.sourceFile}:${ctx.catchLine}`);
  console.error("originalExceptionStackTrace:\n", originalStack);
  console.error("catchSiteStackTrace:\n", catchSiteStack);
  console.error("rawExceptionObject:", err);
  console.error("==========================================================================");
}

/** TEMP RUNTIME DIAGNOSTIC — auth snapshot at Firestore getDoc time. */
async function logRuntimeAuthAtGetDoc(
  label: string,
  extra?: Record<string, unknown>
): Promise<void> {
  const user = auth.currentUser;
  let idTokenPrefix20: string | null = null;
  let idTokenError: string | null = null;
  if (user) {
    try {
      const token = await user.getIdToken();
      idTokenPrefix20 = token.slice(0, 20);
    } catch (e) {
      idTokenError = e instanceof Error ? e.message : String(e);
    }
  }
  console.log("[RUNTIME AUTH DIAGNOSTIC]", label, {
    currentUser: user,
    uid: user?.uid ?? null,
    email: user?.email ?? null,
    idTokenPrefix20,
    idTokenError,
    authAppName: auth.app.name,
    dbAppName: db.app.name,
    authProjectId: auth.app.options.projectId,
    dbProjectId: db.app.options.projectId,
    sameFirebaseAppInstance: auth.app === db.app,
    authCurrentUserIsNull: user == null,
    ...extra,
  });
}

/** Diagnostic-only: extract Firebase error.code / message without changing control flow. */
function firestoreErrorFields(err: unknown): { code: string; message: string } {
  const code =
    err !== null &&
    typeof err === "object" &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string"
      ? (err as { code: string }).code
      : "unknown";
  const message = err instanceof Error ? err.message : String(err);
  return { code, message };
}

/**
 * Diagnostic-only: log full Firebase error and throw a message that includes
 * code, message, collection, and document path for UI display.
 */
function throwFirestoreDiagnosticError(
  err: unknown,
  ctx: {
    collection: string;
    documentPath: string;
    operation: string;
  }
): never {
  const { code, message } = firestoreErrorFields(err);
  console.error("FIRESTORE OP FAILED", {
    collection: ctx.collection,
    documentPath: ctx.documentPath,
    operation: ctx.operation,
    code,
    message,
    error: err,
  });
  throw new Error(
    [
      `Firestore ${ctx.operation} failed`,
      `code: ${code}`,
      `message: ${message}`,
      `collection: ${ctx.collection}`,
      `documentPath: ${ctx.documentPath}`,
    ].join("\n")
  );
}

/** Stable Firestore document id from a business key. */
export function toSafeDocId(raw: string): string {
  return encodeURIComponent(raw.trim())
    .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%/g, "_");
}

interface PlannedCustomerWrite {
  id: string;
  data: Omit<ReferenceCustomer, "id">;
  isNew: boolean;
  previous: DocumentData | null;
}

interface PlannedTicketWrite {
  id: string;
  data: Omit<InvoiceClientLink, "id">;
  isNew: boolean;
  previous: DocumentData | null;
}

export interface CanalPersistPlan {
  customers: PlannedCustomerWrite[];
  tickets: PlannedTicketWrite[];
  newCustomers: number;
  updatedCustomers: number;
}

async function fetchDocsByIds(
  collectionName: string,
  ids: string[]
): Promise<Map<string, DocumentData>> {
  const result = new Map<string, DocumentData>();
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length > 0) {
    await logRuntimeAuthAtGetDoc("BEFORE first getDoc()", {
      collection: collectionName,
      documentId: unique[0],
      documentPath: `${collectionName}/${unique[0]}`,
      operation: "get",
    });
  }
  for (let i = 0; i < unique.length; i += 50) {
    const slice = unique.slice(i, i + 50);
    await Promise.all(
      slice.map(async (id) => {
        const documentPath = `${collectionName}/${id}`;
        console.log("[CanalDeVente] Firestore read", {
          collection: collectionName,
          documentId: id,
          documentPath,
          operation: "get",
        });
        try {
          const snap = await getDoc(doc(db, collectionName, id));
          if (snap.exists()) result.set(id, snap.data());
        } catch (error) {
          captureFirstRuntimeFirestoreFailure(error, {
            collection: collectionName,
            documentPath,
            operation: "getDoc",
            firestoreCall: "getDoc(doc(db, collectionName, id))",
            sourceFile: "src/credit-control/utils/canalDeVentePersist.ts",
            originatingCallLine: 203,
            catchLine: 206,
          });
          const { code } = firestoreErrorFields(error);
          await logRuntimeAuthAtGetDoc("AFTER failing getDoc()", {
            collection: collectionName,
            documentId: id,
            documentPath,
            operation: "getDoc",
            firebaseErrorCode: code,
            firebaseError: error,
          });
          throwFirestoreDiagnosticError(error, {
            collection: collectionName,
            documentPath,
            operation: "getDoc",
          });
        }
      })
    );
  }
  return result;
}

/**
 * Build upsert plans from parsed rows. Reads existing docs for rollback snapshots.
 *
 * Customer optimisation (Sprint 3A.1): one ReferenceCustomer write per Client Code
 * (Map last-row-wins). Every distinct TICKET still becomes one InvoiceClientLink write.
 */
export async function buildCanalPersistPlan(
  rows: CanalDeVenteParsedRow[]
): Promise<CanalPersistPlan> {
  const customerByCode = new Map<
    string,
    { row: CanalDeVenteParsedRow; id: string }
  >();
  const tickets: { row: CanalDeVenteParsedRow; id: string }[] = [];

  for (const row of rows) {
    const customerId = toSafeDocId(row.clientCode);
    customerByCode.set(row.clientCode, { row, id: customerId });
    if (row.ticket) {
      tickets.push({ row, id: toSafeDocId(row.ticket) });
    }
  }

  const existingCustomers = await fetchDocsByIds(
    CREDIT_CONTROL_COLLECTIONS.referenceCustomers,
    [...customerByCode.values()].map((c) => c.id)
  );
  const existingTickets = await fetchDocsByIds(
    CREDIT_CONTROL_COLLECTIONS.invoiceClientLinks,
    tickets.map((t) => t.id)
  );

  const customerWrites: PlannedCustomerWrite[] = [];
  let newCustomers = 0;
  let updatedCustomers = 0;

  for (const { row, id } of customerByCode.values()) {
    const previous = existingCustomers.get(id) ?? null;
    const isNew = !previous;
    if (isNew) newCustomers += 1;
    else updatedCustomers += 1;

    const lastUpdated = row.referenceDate ?? new Date().toISOString();
    const prenom =
      previous && typeof previous.prenom === "string" ? previous.prenom : "";

    customerWrites.push({
      id,
      isNew,
      previous,
      data: {
        clientCode: row.clientCode,
        customerName: row.customerName,
        prenom,
        salesperson: row.salesperson,
        category: row.category,
        lastUpdated,
      },
    });
  }

  const ticketWrites: PlannedTicketWrite[] = [];
  const seenTicketIds = new Set<string>();
  for (const { row, id } of tickets) {
    if (seenTicketIds.has(id)) continue;
    seenTicketIds.add(id);
    const previous = existingTickets.get(id) ?? null;
    const customerId = toSafeDocId(row.clientCode);
    const now = row.referenceDate ?? new Date().toISOString();
    ticketWrites.push({
      id,
      isNew: !previous,
      previous,
      data: {
        invoiceNumber: row.ticket,
        clientCode: row.clientCode,
        referenceCustomerId: customerId,
        customerName: row.customerName,
        prenom: "",
        linkSource: "import",
        createdDate:
          previous && previous.createdDate != null
            ? (previous.createdDate as string | number)
            : now,
        lastUpdated: now,
      },
    });
  }

  return {
    customers: customerWrites,
    tickets: ticketWrites,
    newCustomers,
    updatedCustomers,
  };
}

/**
 * Restore previous documents or delete ones created in this import.
 */
export async function rollbackCanalPersistPlan(
  customers: PlannedCustomerWrite[],
  tickets: PlannedTicketWrite[]
): Promise<void> {
  const restores: Array<{
    ref: ReturnType<typeof doc>;
    previous: DocumentData | null;
    isNew: boolean;
  }> = [];

  for (const c of customers) {
    restores.push({
      ref: doc(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers, c.id),
      previous: c.previous,
      isNew: c.isNew,
    });
  }
  for (const t of tickets) {
    restores.push({
      ref: doc(db, CREDIT_CONTROL_COLLECTIONS.invoiceClientLinks, t.id),
      previous: t.previous,
      isNew: t.isNew,
    });
  }

  for (let i = 0; i < restores.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    const slice = restores.slice(i, i + BATCH_LIMIT);
    for (const item of slice) {
      if (item.isNew || item.previous == null) {
        batch.delete(item.ref);
      } else {
        batch.set(item.ref, item.previous);
      }
    }
    try {
      await batch.commit();
    } catch (e) {
      console.error("Canal de Vente rollback batch failed", e);
    }
  }
}

/**
 * Apply persist plan. On failure, attempts full rollback of this import's writes.
 * Diagnostic logging only — does not change write behaviour or error objects.
 */
async function commitBatchGroup(
  collectionName: string,
  ops: Array<{
    ref: ReturnType<typeof doc>;
    data: DocumentData;
    documentId: string;
    operation: "set";
  }>
): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + BATCH_LIMIT);
    for (const op of slice) {
      console.log("[CanalDeVente] Firestore write queued", {
        collection: collectionName,
        documentId: op.documentId,
        operation: op.operation,
      });
      batch.set(op.ref, op.data, { merge: true });
    }
    console.log(`Starting batch for ${collectionName}`);
    try {
      await batch.commit();
      console.log("Batch completed");
    } catch (error) {
      const documentPaths = slice.map(
        (op) => `${collectionName}/${op.documentId}`
      );
      captureFirstRuntimeFirestoreFailure(error, {
        collection: collectionName,
        documentPath: documentPaths.join(", "),
        operation: "writeBatch.commit",
        firestoreCall: "writeBatch(db).set(...); await batch.commit()",
        sourceFile: "src/credit-control/utils/canalDeVentePersist.ts",
        originatingCallLine: 405,
        catchLine: 411,
      });
      const { code, message } = firestoreErrorFields(error);
      console.error("Batch failed", {
        collection: collectionName,
        code,
        message,
        documentPaths,
        error,
      });
      for (const op of slice) {
        console.error("FIRESTORE WRITE FAILED", {
          collection: collectionName,
          documentId: op.documentId,
          documentPath: `${collectionName}/${op.documentId}`,
          operation: op.operation,
          code,
          message,
          error,
        });
      }
      throwFirestoreDiagnosticError(error, {
        collection: collectionName,
        documentPath: documentPaths.join(", "),
        operation: "writeBatch.commit",
      });
    }
  }
}

export async function commitCanalPersistPlan(
  plan: CanalPersistPlan
): Promise<void> {
  const customerOps = plan.customers.map((c) => ({
    ref: doc(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers, c.id),
    data: { ...c.data },
    documentId: c.id,
    operation: "set" as const,
  }));

  const ticketOps = plan.tickets.map((t) => ({
    ref: doc(db, CREDIT_CONTROL_COLLECTIONS.invoiceClientLinks, t.id),
    data: { ...t.data },
    documentId: t.id,
    operation: "set" as const,
  }));

  try {
    await commitBatchGroup(CREDIT_CONTROL_COLLECTIONS.referenceCustomers, customerOps);
    await commitBatchGroup(CREDIT_CONTROL_COLLECTIONS.invoiceClientLinks, ticketOps);
  } catch (err) {
    await rollbackCanalPersistPlan(plan.customers, plan.tickets);
    throw err;
  }
}
