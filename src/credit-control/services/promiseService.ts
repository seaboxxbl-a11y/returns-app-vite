/**
 * Credit Control — promise-to-pay service stubs.
 * Promises are operational data and must never be overwritten by imports.
 * No Firestore reads/writes in Sprint 2.
 */

import { collection } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { PromiseToPay } from "../types";

/** Firestore collection reference for promises to pay. */
export const promisesCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.promises
);

/**
 * TODO: Fetch promises for a customer.
 * No Firestore read in this sprint.
 */
export async function getPromisesByCustomerId(
  customerId: string
): Promise<PromiseToPay[]> {
  void customerId;
  // TODO: implement when promise-to-pay sprint begins
  return [];
}

/**
 * TODO: Create a promise to pay.
 * No Firestore write in this sprint.
 */
export async function addPromise(
  promise: Omit<PromiseToPay, "id">
): Promise<string | null> {
  void promise;
  // TODO: implement when promise-to-pay sprint begins
  return null;
}

/**
 * TODO: Update promise status (kept / broken / cancelled).
 * No Firestore write and no business rules in this sprint.
 */
export async function updatePromiseStatus(
  id: string,
  status: PromiseToPay["status"]
): Promise<void> {
  void id;
  void status;
  // TODO: implement when promise workflow sprint begins
}
