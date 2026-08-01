/**
 * Relevé de Compte Firestore persistence with rollback (Sprint 3).
 *
 * Writes only:
 * - ActiveCustomer (cc_activeCustomers) — one per Client Code in the file
 * - Invoice / financial rows (cc_invoices) — keyed by clientCode + invoiceNumber + documentType
 *
 * Matching uses Client Code only (never Customer Name).
 * Does NOT write Canal reference customers or run the invoice matching engine.
 */

import {
  doc,
  getDoc,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "../services/collections";
import type { ReleveCompteParsedRow } from "../types/releveCompteImport";
import { toSafeDocId } from "./canalDeVentePersist";

const BATCH_LIMIT = 400;
const READ_CHUNK = 50;

export function releveInvoiceDocId(row: {
  clientCode: string;
  invoiceNumber: string;
  documentType: string;
}): string {
  return toSafeDocId(
    `${row.clientCode}|${row.invoiceNumber}|${row.documentType || "_"}`
  );
}

export function releveActiveCustomerDocId(clientCode: string): string {
  return toSafeDocId(clientCode);
}

interface PlannedInvoiceWrite {
  id: string;
  data: DocumentData;
  isNew: boolean;
  previous: DocumentData | null;
}

interface PlannedActiveCustomerWrite {
  id: string;
  data: DocumentData;
  isNew: boolean;
  previous: DocumentData | null;
  /** Whether Client Code exists in cc_referenceCustomers. */
  matchedToReference: boolean;
}

export interface RelevePersistPlan {
  invoices: PlannedInvoiceWrite[];
  activeCustomers: PlannedActiveCustomerWrite[];
  invoicesToCreate: number;
  invoicesToUpdate: number;
  customersMatched: number;
  customersUnmatched: number;
  duplicatesExisting: number;
}

async function fetchDocsByIds(
  collectionName: string,
  ids: string[]
): Promise<Map<string, DocumentData>> {
  const result = new Map<string, DocumentData>();
  const unique = [...new Set(ids.filter(Boolean))];
  for (let i = 0; i < unique.length; i += READ_CHUNK) {
    const slice = unique.slice(i, i + READ_CHUNK);
    await Promise.all(
      slice.map(async (id) => {
        const snap = await getDoc(doc(db, collectionName, id));
        if (snap.exists()) result.set(id, snap.data());
      })
    );
  }
  return result;
}

function daysOverdue(dueDate: string | null): number {
  if (!dueDate) return 0;
  const ms = Date.parse(dueDate);
  if (Number.isNaN(ms)) return 0;
  return Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
}

/**
 * Build upsert plan: resolve Client Code from Canal invoice links when missing,
 * check reference customers by Client Code, existing invoices, and ActiveCustomer rows.
 * Reads only — no writes. Never matches on Customer Name.
 */
export async function buildRelevePersistPlan(
  rows: ReleveCompteParsedRow[]
): Promise<RelevePersistPlan> {
  // Firstmag Relevé has no Client Code column — resolve via Canal ticket → clientCode.
  const missingCodeInvoiceIds = [
    ...new Set(
      rows
        .filter((r) => !r.clientCode && r.invoiceNumber)
        .map((r) => toSafeDocId(r.invoiceNumber))
    ),
  ];
  const ticketLinks = await fetchDocsByIds(
    CREDIT_CONTROL_COLLECTIONS.invoiceClientLinks,
    missingCodeInvoiceIds
  );

  const resolvedRows: ReleveCompteParsedRow[] = rows.map((row) => {
    if (row.clientCode) return row;
    const link = ticketLinks.get(toSafeDocId(row.invoiceNumber));
    const code =
      link && typeof link.clientCode === "string" ? link.clientCode.trim() : "";
    return code ? { ...row, clientCode: code } : row;
  });

  const invoiceById = new Map<string, ReleveCompteParsedRow>();
  for (const row of resolvedRows) {
    const id = releveInvoiceDocId(row);
    invoiceById.set(id, row);
  }

  const clientCodes = [
    ...new Set(
      [...invoiceById.values()].map((r) => r.clientCode).filter(Boolean)
    ),
  ];
  const referenceIds = clientCodes.map((c) => toSafeDocId(c));
  const invoiceIds = [...invoiceById.keys()];
  const activeIds = clientCodes.map((c) => releveActiveCustomerDocId(c));

  const [existingRefs, existingInvoices, existingActives] = await Promise.all([
    fetchDocsByIds(CREDIT_CONTROL_COLLECTIONS.referenceCustomers, referenceIds),
    fetchDocsByIds(CREDIT_CONTROL_COLLECTIONS.invoices, invoiceIds),
    fetchDocsByIds(CREDIT_CONTROL_COLLECTIONS.activeCustomers, activeIds),
  ]);

  const importDate = new Date().toISOString();
  const invoices: PlannedInvoiceWrite[] = [];
  let invoicesToCreate = 0;
  let invoicesToUpdate = 0;
  let duplicatesExisting = 0;

  for (const [id, row] of invoiceById) {
    const previous = existingInvoices.get(id) ?? null;
    const isNew = !previous;
    if (isNew) invoicesToCreate += 1;
    else {
      invoicesToUpdate += 1;
      duplicatesExisting += 1;
    }

    const activeId = row.clientCode
      ? releveActiveCustomerDocId(row.clientCode)
      : "";
    const refId = row.clientCode ? toSafeDocId(row.clientCode) : "";
    const hasReference = Boolean(refId && existingRefs.has(refId));
    const days =
      row.daysOverdueFromFile != null
        ? row.daysOverdueFromFile
        : daysOverdue(row.dueDate);

    invoices.push({
      id,
      isNew,
      previous,
      data: {
        invoiceNumber: row.invoiceNumber,
        clientCode: row.clientCode || null,
        customerId: activeId,
        customerReference: row.customerName,
        matchedClientCode: hasReference ? row.clientCode : null,
        documentType: row.documentType,
        invoiceDate: row.invoiceDate,
        dueDate: row.dueDate,
        debit: row.debit,
        credit: row.credit,
        outstandingAmount: row.outstandingAmount,
        runningBalance: row.runningBalance,
        documentReference: row.documentReference,
        currency: row.currency,
        daysOverdue: days,
        importDate,
      },
    });
  }

  type Agg = {
    customerName: string;
    prenom: string;
    outstandingBalance: number;
    invoiceCount: number;
    oldestInvoiceDays: number;
  };
  const aggByCode = new Map<string, Agg>();
  for (const row of invoiceById.values()) {
    if (!row.clientCode) continue;
    const days =
      row.daysOverdueFromFile != null
        ? row.daysOverdueFromFile
        : daysOverdue(row.dueDate);
    const cur = aggByCode.get(row.clientCode) ?? {
      customerName: "",
      prenom: "",
      outstandingBalance: 0,
      invoiceCount: 0,
      oldestInvoiceDays: 0,
    };
    if (!cur.customerName && row.customerName) cur.customerName = row.customerName;
    if (!cur.prenom && row.prenom) cur.prenom = row.prenom;
    cur.outstandingBalance += row.outstandingAmount;
    cur.invoiceCount += 1;
    cur.oldestInvoiceDays = Math.max(cur.oldestInvoiceDays, days);
    aggByCode.set(row.clientCode, cur);
  }

  const activeCustomers: PlannedActiveCustomerWrite[] = [];
  let customersMatched = 0;
  let customersUnmatched = 0;

  for (const clientCode of clientCodes) {
    const id = releveActiveCustomerDocId(clientCode);
    const refId = toSafeDocId(clientCode);
    const matchedToReference = existingRefs.has(refId);
    if (matchedToReference) customersMatched += 1;
    else customersUnmatched += 1;

    const previous = existingActives.get(id) ?? null;
    const agg = aggByCode.get(clientCode)!;
    const previousName =
      previous && typeof previous.customerName === "string"
        ? previous.customerName
        : "";
    const previousPrenom =
      previous && typeof previous.prenom === "string" ? previous.prenom : "";

    activeCustomers.push({
      id,
      isNew: !previous,
      previous,
      matchedToReference,
      data: {
        clientCode,
        referenceCustomerId: matchedToReference ? refId : null,
        customerName: agg.customerName || previousName || clientCode,
        prenom: agg.prenom || previousPrenom || "",
        outstandingBalance: agg.outstandingBalance,
        invoiceCount: agg.invoiceCount,
        oldestInvoiceDays: agg.oldestInvoiceDays,
        lastImportDate: importDate,
      },
    });
  }

  // Rows still without Client Code after ticket lookup count as unmatched.
  const unresolved = [...invoiceById.values()].filter((r) => !r.clientCode);
  if (unresolved.length) {
    const uniqueNames = new Set(
      unresolved.map((r) => r.customerName || r.invoiceNumber)
    );
    customersUnmatched += uniqueNames.size;
  }

  return {
    invoices,
    activeCustomers,
    invoicesToCreate,
    invoicesToUpdate,
    customersMatched,
    customersUnmatched,
    duplicatesExisting,
  };
}

export async function rollbackRelevePersistPlan(
  plan: RelevePersistPlan
): Promise<void> {
  const restores: Array<{
    ref: ReturnType<typeof doc>;
    previous: DocumentData | null;
    isNew: boolean;
  }> = [];

  for (const inv of plan.invoices) {
    restores.push({
      ref: doc(db, CREDIT_CONTROL_COLLECTIONS.invoices, inv.id),
      previous: inv.previous,
      isNew: inv.isNew,
    });
  }
  for (const ac of plan.activeCustomers) {
    restores.push({
      ref: doc(db, CREDIT_CONTROL_COLLECTIONS.activeCustomers, ac.id),
      previous: ac.previous,
      isNew: ac.isNew,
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
      console.error("Relevé Compte rollback batch failed", e);
    }
  }
}

async function commitBatchGroup(
  collectionName: string,
  ops: Array<{ ref: ReturnType<typeof doc>; data: DocumentData }>
): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + BATCH_LIMIT);
    for (const op of slice) {
      batch.set(op.ref, op.data, { merge: true });
    }
    try {
      await batch.commit();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const code =
        err !== null &&
        typeof err === "object" &&
        "code" in err &&
        typeof (err as { code: unknown }).code === "string"
          ? (err as { code: string }).code
          : "unknown";
      console.error("Relevé Firestore batch failed", {
        collection: collectionName,
        code,
        message,
        error: err,
      });
      throw err;
    }
  }
}

/**
 * Apply persist plan. On failure, attempts full rollback of this import's writes.
 */
export async function commitRelevePersistPlan(
  plan: RelevePersistPlan
): Promise<void> {
  const activeOps = plan.activeCustomers.map((c) => ({
    ref: doc(db, CREDIT_CONTROL_COLLECTIONS.activeCustomers, c.id),
    data: { ...c.data },
  }));
  const invoiceOps = plan.invoices.map((inv) => ({
    ref: doc(db, CREDIT_CONTROL_COLLECTIONS.invoices, inv.id),
    data: { ...inv.data },
  }));

  try {
    await commitBatchGroup(
      CREDIT_CONTROL_COLLECTIONS.activeCustomers,
      activeOps
    );
    await commitBatchGroup(CREDIT_CONTROL_COLLECTIONS.invoices, invoiceOps);
  } catch (err) {
    await rollbackRelevePersistPlan(plan);
    throw err;
  }
}
