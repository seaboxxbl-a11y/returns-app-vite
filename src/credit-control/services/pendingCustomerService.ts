/**
 * Credit Control — Pending customers (Sprint 3.5 / 3.5.1).
 *
 * Customer-centric: ONE cc_pendingCustomers document per customer name.
 * Multiple Relevé invoices append into that document's `invoices` list.
 *
 * Writes ONLY to cc_pendingCustomers.
 * NEVER writes to cc_referenceCustomers / cc_activeCustomers.
 */

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type {
  PendingCustomer,
  PendingCustomerInvoice,
  PendingCustomerStatus,
} from "../types";
import type { ReleveCompteMatchRow } from "../types/releveCompteImport";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import { publishCreditControlEvent } from "../../platform/services/creditControlPublisher";

export const pendingCustomersCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.pendingCustomers
);

const PENDING_REASON = "Missing from Canal de Vente" as const;
const REFERENCE_SOURCE = "Relevé Compte" as const;

export type UpsertPendingInvoiceInput = {
  customerName: string;
  invoiceNumber: string;
  documentType: string;
  amount: number;
  dueDate: string;
};

function buildInvoiceEntry(
  input: UpsertPendingInvoiceInput,
  importDate: string
): PendingCustomerInvoice {
  return {
    invoiceNumber: input.invoiceNumber.trim(),
    documentType: input.documentType.trim(),
    dueDate: input.dueDate || "",
    amount: Number.isFinite(input.amount) ? input.amount : 0,
    importDate,
  };
}

function mapInvoices(raw: unknown): PendingCustomerInvoice[] {
  if (!Array.isArray(raw)) return [];
  const out: PendingCustomerInvoice[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const invoiceNumber =
      typeof r.invoiceNumber === "string" ? r.invoiceNumber : "";
    if (!invoiceNumber) continue;
    out.push({
      invoiceNumber,
      documentType: typeof r.documentType === "string" ? r.documentType : "",
      dueDate: typeof r.dueDate === "string" ? r.dueDate : "",
      amount: typeof r.amount === "number" ? r.amount : 0,
      importDate: typeof r.importDate === "string" ? r.importDate : "",
    });
  }
  return out;
}

/**
 * Map Firestore data → PendingCustomer.
 * Also accepts legacy Sprint 3.5 invoice-centric docs (single top-level invoice fields).
 */
export function mapPendingCustomer(
  id: string,
  data: Record<string, unknown>
): PendingCustomer {
  let invoices = mapInvoices(data.invoices);

  // Legacy shape: one invoice at the document root
  if (
    invoices.length === 0 &&
    typeof data.invoiceNumber === "string" &&
    data.invoiceNumber.trim()
  ) {
    invoices = [
      {
        invoiceNumber: data.invoiceNumber.trim(),
        documentType:
          typeof data.documentType === "string" ? data.documentType : "",
        dueDate: typeof data.dueDate === "string" ? data.dueDate : "",
        amount: typeof data.amount === "number" ? data.amount : 0,
        importDate:
          typeof data.importDate === "string"
            ? data.importDate
            : typeof data.createdDate === "string"
              ? data.createdDate
              : "",
      },
    ];
  }

  const createdDate =
    typeof data.createdDate === "string"
      ? data.createdDate
      : typeof data.importDate === "string"
        ? data.importDate
        : "";
  const lastUpdated =
    typeof data.lastUpdated === "string" ? data.lastUpdated : createdDate;

  return {
    id,
    customerName:
      typeof data.customerName === "string" ? data.customerName : "",
    status: (data.status as PendingCustomerStatus) || "pending",
    referenceSource: REFERENCE_SOURCE,
    pendingReason: PENDING_REASON,
    createdDate,
    lastUpdated,
    invoices,
    clientCode: null,
    salesperson: null,
    category: null,
    mergedReferenceCustomerId:
      typeof data.mergedReferenceCustomerId === "string"
        ? data.mergedReferenceCustomerId
        : null,
    mergedAt: typeof data.mergedAt === "string" ? data.mergedAt : null,
  };
}

/**
 * Find an open pending customer by exact Relevé customer name.
 * Exact match only — never fuzzy / case-fold inventing.
 */
export async function findPendingCustomerByName(
  customerName: string
): Promise<PendingCustomer | null> {
  const name = customerName.trim();
  const q = query(
    pendingCustomersCollection,
    where("customerName", "==", name)
  );
  const snap = await getDocs(q);
  for (const d of snap.docs) {
    const mapped = mapPendingCustomer(d.id, d.data() as Record<string, unknown>);
    if (mapped.status === "pending") return mapped;
  }
  return null;
}

export type UpsertPendingInvoiceResult = {
  pending: PendingCustomer;
  /** Whether a new customer document was created. */
  created: boolean;
  /** Whether the invoice was newly appended (false if it was already listed). */
  invoiceAdded: boolean;
};

/**
 * Ensure ONE pending customer per name; append the invoice to that record.
 * Does not invent Client Code, Salesperson, Category, etc.
 */
export async function upsertPendingCustomerInvoice(
  input: UpsertPendingInvoiceInput
): Promise<UpsertPendingInvoiceResult> {
  const now = new Date().toISOString();
  const customerName = input.customerName.trim();
  const invoiceEntry = buildInvoiceEntry(input, now);

  const existing = await findPendingCustomerByName(customerName);

  if (existing) {
    const invoices = [...existing.invoices];
    const idx = invoices.findIndex(
      (i) => i.invoiceNumber === invoiceEntry.invoiceNumber
    );
    let invoiceAdded = false;
    if (idx >= 0) {
      invoices[idx] = invoiceEntry;
    } else {
      invoices.push(invoiceEntry);
      invoiceAdded = true;
    }

    await updateDoc(
      doc(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers, existing.id),
      {
        customerName,
        status: "pending",
        referenceSource: REFERENCE_SOURCE,
        pendingReason: PENDING_REASON,
        lastUpdated: now,
        invoices,
        // Clear legacy root invoice fields if present
        invoiceNumber: null,
        documentType: null,
        amount: null,
        dueDate: null,
        importDate: null,
        clientCode: null,
        salesperson: null,
        category: null,
      }
    );

    return {
      pending: {
        ...existing,
        customerName,
        lastUpdated: now,
        invoices,
        pendingReason: PENDING_REASON,
      },
      created: false,
      invoiceAdded,
    };
  }

  const payload = {
    customerName,
    status: "pending" as const,
    referenceSource: REFERENCE_SOURCE,
    pendingReason: PENDING_REASON,
    createdDate: now,
    lastUpdated: now,
    invoices: [invoiceEntry],
    clientCode: null,
    salesperson: null,
    category: null,
    mergedReferenceCustomerId: null,
    mergedAt: null,
  };

  const ref = await addDoc(pendingCustomersCollection, payload);
  const pending: PendingCustomer = {
    id: ref.id,
    ...payload,
  };
  try {
    publishCreditControlEvent({
      eventType: "customer.blocked",
      user: "import",
      entity: "customer",
      entityId: pending.id,
      customerId: pending.id,
      customerName: pending.customerName,
      summary: `Pending customer created · ${pending.customerName}`,
      payload: {
        invoiceNumber: invoiceEntry.invoiceNumber,
        pendingReason: PENDING_REASON,
      },
    });
  } catch {
    /* platform fan-out best-effort */
  }
  return {
    pending,
    created: true,
    invoiceAdded: true,
  };
}

/** Map a Relevé match row → upsert pending invoice on the customer record. */
export async function createPendingCustomerFromMatchRow(
  row: ReleveCompteMatchRow
): Promise<UpsertPendingInvoiceResult> {
  return upsertPendingCustomerInvoice({
    customerName: row.customerName,
    invoiceNumber: row.invoiceNumber,
    documentType: row.documentType,
    amount: row.amount,
    dueDate: row.dueDate,
  });
}

export async function getPendingCustomerById(
  id: string
): Promise<PendingCustomer | null> {
  const snap = await getDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers, id)
  );
  if (!snap.exists()) return null;
  return mapPendingCustomer(snap.id, snap.data() as Record<string, unknown>);
}

/**
 * Remove one invoice from a pending customer.
 * Deletes the customer document only when no invoices remain.
 */
export async function removeInvoiceFromPendingCustomer(
  pendingId: string,
  invoiceNumber: string
): Promise<"updated" | "deleted"> {
  const current = await getPendingCustomerById(pendingId);
  if (!current) return "deleted";

  const invoices = current.invoices.filter(
    (i) => i.invoiceNumber !== invoiceNumber.trim()
  );

  if (invoices.length === 0) {
    await deleteDoc(
      doc(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers, pendingId)
    );
    return "deleted";
  }

  const now = new Date().toISOString();
  await updateDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers, pendingId),
    {
      invoices,
      lastUpdated: now,
    }
  );
  return "updated";
}

/**
 * @deprecated Prefer removeInvoiceFromPendingCustomer — deletes the whole customer.
 * Kept for rare full cleanup.
 */
export async function deletePendingCustomer(id: string): Promise<void> {
  await deleteDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers, id));
}

/**
 * Architecture stub for a later Canal de Vente sprint.
 * DO NOT call from Canal import yet.
 *
 * Future: merge ONE pending customer (with all invoices[]) into ONE official customer.
 */
export async function markPendingCustomerMerged(
  pendingId: string,
  referenceCustomerId: string
): Promise<void> {
  const existing = await getPendingCustomerById(pendingId);
  await updateDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers, pendingId),
    {
      status: "merged",
      mergedReferenceCustomerId: referenceCustomerId,
      mergedAt: new Date().toISOString(),
      lastUpdated: new Date().toISOString(),
    }
  );
  try {
    publishCreditControlEvent({
      eventType: "customer.unblocked",
      user: "system",
      entity: "customer",
      entityId: pendingId,
      customerId: referenceCustomerId,
      customerName: existing?.customerName ?? null,
      summary: `Pending customer merged · ${existing?.customerName ?? pendingId}`,
      payload: {
        pendingId,
        referenceCustomerId,
      },
    });
  } catch {
    /* platform fan-out best-effort */
  }
}
