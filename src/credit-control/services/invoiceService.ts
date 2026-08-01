/**
 * Credit Control — invoice service (Relevé Compte).
 *
 * Sprint 4.1: cc_invoices are READ-ONLY from the UI.
 * Creates / status changes happen ONLY via releveCompteSync.
 * Manual editing is forbidden.
 */

import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { Invoice, InvoiceStatus } from "../types";

/** Firestore collection reference for invoices. */
export const invoicesCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.invoices
);

function mapInvoice(id: string, data: Record<string, unknown>): Invoice {
  const statusRaw = typeof data.status === "string" ? data.status : "";
  const status: InvoiceStatus =
    statusRaw === "Settled"
      ? "Settled"
      : statusRaw === "Pending Customer"
        ? "Pending Customer"
        : "Outstanding";

  return {
    id,
    invoiceNumber:
      typeof data.invoiceNumber === "string" ? data.invoiceNumber : "",
    clientCode:
      typeof data.clientCode === "string"
        ? data.clientCode
        : data.clientCode === null
          ? null
          : null,
    customerName:
      typeof data.customerName === "string"
        ? data.customerName
        : typeof data.customerReference === "string"
          ? data.customerReference
          : "",
    amount:
      typeof data.amount === "number"
        ? data.amount
        : typeof data.outstandingAmount === "number"
          ? data.outstandingAmount
          : 0,
    documentType:
      typeof data.documentType === "string" ? data.documentType : "",
    invoiceDate:
      typeof data.invoiceDate === "string" || typeof data.invoiceDate === "number"
        ? data.invoiceDate
        : null,
    dueDate:
      typeof data.dueDate === "string" || typeof data.dueDate === "number"
        ? data.dueDate
        : null,
    status,
    createdDate:
      typeof data.createdDate === "string" || typeof data.createdDate === "number"
        ? data.createdDate
        : null,
    lastUpdated:
      typeof data.lastUpdated === "string" || typeof data.lastUpdated === "number"
        ? data.lastUpdated
        : null,
    lastImportedAt:
      typeof data.lastImportedAt === "string" ||
      typeof data.lastImportedAt === "number"
        ? data.lastImportedAt
        : null,
    importBatchId:
      typeof data.importBatchId === "string" ? data.importBatchId : null,
  };
}

/** Fetch one invoice by document id (read-only). */
export async function getInvoiceById(id: string): Promise<Invoice | null> {
  const snap = await getDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.invoices, id));
  if (!snap.exists()) return null;
  return mapInvoice(snap.id, snap.data() as Record<string, unknown>);
}

/** List all invoices (read-only). */
export async function listInvoices(): Promise<Invoice[]> {
  const snap = await getDocs(invoicesCollection);
  return snap.docs.map((d) =>
    mapInvoice(d.id, d.data() as Record<string, unknown>)
  );
}

/**
 * @deprecated Manual / ad-hoc writes are forbidden (Sprint 4.1).
 * Invoices change only through Relevé synchronization.
 */
export async function upsertInvoice(
  _invoice: Omit<Invoice, "id"> & { id?: string }
): Promise<string | null> {
  throw new Error(
    "cc_invoices are read-only. Invoice changes are allowed only via Relevé synchronization."
  );
}
