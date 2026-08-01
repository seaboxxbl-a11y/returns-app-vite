/**
 * Credit Control — Canal de Vente (reference customer) service.
 * Sprint 3A: read helpers used by the import engine; upserts go through canalDeVentePersist.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { ReferenceCustomer } from "../types";
import { toSafeDocId } from "../utils/canalDeVentePersist";

/** Firestore collection reference for Canal de Vente reference customers. */
export const referenceCustomersCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.referenceCustomers
);

/**
 * Fetch a Canal de Vente reference customer by document id.
 */
export async function getReferenceCustomerById(
  id: string
): Promise<ReferenceCustomer | null> {
  const snap = await getDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers, id)
  );
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as Omit<ReferenceCustomer, "id">) };
}

/**
 * Fetch a reference customer by client code (document id = safe client code).
 */
export async function getReferenceCustomerByClientCode(
  clientCode: string
): Promise<ReferenceCustomer | null> {
  const id = toSafeDocId(clientCode);
  return getReferenceCustomerById(id);
}

/**
 * List all Canal de Vente reference customers.
 */
export async function listReferenceCustomers(): Promise<ReferenceCustomer[]> {
  const snap = await getDocs(referenceCustomersCollection);
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<ReferenceCustomer, "id">),
  }));
}

/**
 * @deprecated Prefer the Canal de Vente import engine (`importCanalDeVente`),
 * which upserts transactionally. Kept as a single-doc helper for tooling.
 */
export async function upsertReferenceCustomer(
  customer: Omit<ReferenceCustomer, "id"> & { id?: string }
): Promise<string | null> {
  const { setDoc } = await import("firebase/firestore");
  const id = customer.id ?? toSafeDocId(customer.clientCode);
  await setDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers, id),
    {
      clientCode: customer.clientCode,
      customerName: customer.customerName,
      prenom: customer.prenom,
      salesperson: customer.salesperson,
      category: customer.category,
      lastUpdated: customer.lastUpdated,
    },
    { merge: true }
  );
  return id;
}
