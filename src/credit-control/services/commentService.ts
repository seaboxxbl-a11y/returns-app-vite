/**
 * Credit Control — comment service stubs.
 * Comments are Credit Control operational data and must never be overwritten by imports.
 * No Firestore reads/writes in Sprint 2.
 */

import { collection } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { Comment } from "../types";

/** Firestore collection reference for Credit Control comments. */
export const commentsCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.comments
);

/**
 * TODO: Fetch comments for a customer.
 * No Firestore read in this sprint.
 */
export async function getCommentsByCustomerId(
  customerId: string
): Promise<Comment[]> {
  void customerId;
  // TODO: implement when comments UI sprint begins
  return [];
}

/**
 * TODO: Create a comment for a customer.
 * No Firestore write in this sprint.
 */
export async function addComment(
  comment: Omit<Comment, "id">
): Promise<string | null> {
  void comment;
  // TODO: implement when comments UI sprint begins
  return null;
}
