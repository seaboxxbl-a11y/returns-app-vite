/**
 * Credit Control — notification service stubs.
 * Depends only on types + collection constants. No Firestore reads/writes.
 */

import { collection } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { Notification } from "../types";

/** Firestore collection reference for Credit Control notifications. */
export const notificationsCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.notifications
);

/**
 * TODO: List notifications for a user.
 * No Firestore read yet.
 */
export async function listNotificationsByUserId(
  userId: string
): Promise<Notification[]> {
  void userId;
  // TODO: implement when notifications sprint begins
  return [];
}

/**
 * TODO: Create a notification.
 * No Firestore write yet.
 */
export async function addNotification(
  notification: Omit<Notification, "id">
): Promise<string | null> {
  void notification;
  // TODO: implement when notifications sprint begins
  return null;
}
