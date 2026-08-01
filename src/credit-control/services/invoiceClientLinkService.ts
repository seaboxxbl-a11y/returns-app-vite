/**
 * Credit Control — invoice ↔ client-code link service.
 * Sprint 3A stores Canal TICKET rows as import references (not Relevé matching).
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { InvoiceClientLink } from "../types";
import { toSafeDocId } from "../utils/canalDeVentePersist";

/** Firestore collection reference for invoice → client-code links. */
export const invoiceClientLinksCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.invoiceClientLinks
);

/**
 * Fetch a link by invoice number (document id = safe ticket).
 */
export async function getInvoiceClientLinkByInvoiceNumber(
  invoiceNumber: string
): Promise<InvoiceClientLink | null> {
  const id = toSafeDocId(invoiceNumber);
  const snap = await getDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.invoiceClientLinks, id)
  );
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<InvoiceClientLink, "id">) };
}

/**
 * List links for a client code.
 */
export async function listInvoiceClientLinksByClientCode(
  clientCode: string
): Promise<InvoiceClientLink[]> {
  const q = query(
    invoiceClientLinksCollection,
    where("clientCode", "==", clientCode)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<InvoiceClientLink, "id">),
  }));
}

/**
 * @deprecated Prefer Canal import engine for bulk ticket references.
 * Single-doc helper for tooling only — does not run matching.
 */
export async function upsertInvoiceClientLink(
  link: Omit<InvoiceClientLink, "id"> & { id?: string }
): Promise<string | null> {
  const { setDoc } = await import("firebase/firestore");
  const id = link.id ?? toSafeDocId(link.invoiceNumber);
  await setDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.invoiceClientLinks, id),
    {
      invoiceNumber: link.invoiceNumber,
      clientCode: link.clientCode,
      referenceCustomerId: link.referenceCustomerId,
      customerName: link.customerName,
      prenom: link.prenom,
      linkSource: link.linkSource,
      createdDate: link.createdDate,
      lastUpdated: link.lastUpdated,
    },
    { merge: true }
  );
  return id;
}
