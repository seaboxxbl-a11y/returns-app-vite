/**
 * Credit Control — management request service stubs.
 * Management requests are operational data and must never be overwritten by imports.
 * No Firestore reads/writes in Sprint 2.
 */

import { collection } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { ManagementRequest } from "../types";

/** Firestore collection reference for management requests. */
export const managementRequestsCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.managementRequests
);

/**
 * TODO: Fetch management requests for a customer.
 * No Firestore read in this sprint.
 */
export async function getManagementRequestsByCustomerId(
  customerId: string
): Promise<ManagementRequest[]> {
  void customerId;
  // TODO: implement when management-request sprint begins
  return [];
}

/**
 * TODO: Create a management request.
 * No Firestore write in this sprint.
 */
export async function addManagementRequest(
  request: Omit<ManagementRequest, "id">
): Promise<string | null> {
  void request;
  // TODO: implement when management-request sprint begins
  return null;
}

/**
 * TODO: Mark a management request completed.
 * No Firestore write and no workflow rules in this sprint.
 */
export async function completeManagementRequest(
  id: string,
  completedBy: string
): Promise<void> {
  void id;
  void completedBy;
  // TODO: implement when management-request workflow sprint begins
}
