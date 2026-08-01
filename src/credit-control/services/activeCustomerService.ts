/**
 * Credit Control — Relevé de Compte (active customer) service stubs.
 * Depends only on types + collection constants. No Firestore reads/writes.
 */

import { collection } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { ActiveCustomer } from "../types";

/** Firestore collection reference for active (unpaid) customers. */
export const activeCustomersCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.activeCustomers
);

/**
 * TODO: Fetch an active customer by document id.
 * No Firestore read in this sprint.
 */
export async function getActiveCustomerById(
  id: string
): Promise<ActiveCustomer | null> {
  void id;
  // TODO: implement when Relevé workspace sprint begins
  return null;
}

/**
 * TODO: List active customers (unpaid workspace).
 * No Firestore read in this sprint.
 */
export async function listActiveCustomers(): Promise<ActiveCustomer[]> {
  // TODO: implement when Relevé workspace listing sprint begins
  return [];
}

/**
 * TODO: Upsert an active customer from Relevé import.
 * No Firestore write and no import engine in this sprint.
 */
export async function upsertActiveCustomer(
  customer: Omit<ActiveCustomer, "id"> & { id?: string }
): Promise<string | null> {
  void customer;
  // TODO: implement in Sprint 3+ import persistence (not Sprint 2)
  return null;
}

/**
 * TODO: Remove an active customer when they no longer appear on Relevé
 * (treated as paid / cleared from the working list).
 * No Firestore write in this sprint.
 */
export async function removeActiveCustomerIfCleared(id: string): Promise<void> {
  void id;
  // TODO: implement when Relevé sync / paid-invoice rules are defined
}
