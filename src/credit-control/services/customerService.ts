/**
 * Credit Control — Customers browse service (Sprint 2).
 * READ ONLY against cc_referenceCustomers. No writes.
 */

import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type { ReferenceCustomer } from "../types";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";

const referenceCustomersCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.referenceCustomers
);

function mapReferenceCustomer(
  id: string,
  data: Record<string, unknown>
): ReferenceCustomer {
  return {
    id,
    clientCode: typeof data.clientCode === "string" ? data.clientCode : "",
    customerName: typeof data.customerName === "string" ? data.customerName : "",
    prenom: typeof data.prenom === "string" ? data.prenom : "",
    salesperson: typeof data.salesperson === "string" ? data.salesperson : "",
    category: typeof data.category === "string" ? data.category : "",
    lastUpdated:
      typeof data.lastUpdated === "string" || typeof data.lastUpdated === "number"
        ? data.lastUpdated
        : null,
  };
}

/**
 * List all reference customers (single collection getDocs).
 * Filtering / sorting / pagination happen in memory on the client.
 */
export async function listCustomers(): Promise<ReferenceCustomer[]> {
  const snap = await getDocs(referenceCustomersCollection);
  return snap.docs.map((d) =>
    mapReferenceCustomer(d.id, d.data() as Record<string, unknown>)
  );
}

/**
 * Fetch one customer by Firestore document id.
 */
export async function getCustomerById(
  id: string
): Promise<ReferenceCustomer | null> {
  const snap = await getDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers, id)
  );
  if (!snap.exists()) return null;
  return mapReferenceCustomer(snap.id, snap.data() as Record<string, unknown>);
}

/**
 * Raw document fields for the profile page (every stored field).
 */
export async function getCustomerDocumentRaw(
  id: string
): Promise<{ id: string; fields: Record<string, unknown> } | null> {
  const snap = await getDoc(
    doc(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers, id)
  );
  if (!snap.exists()) return null;
  return { id: snap.id, fields: snap.data() as Record<string, unknown> };
}
