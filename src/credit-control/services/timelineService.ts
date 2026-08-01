/**
 * Credit Control — timeline service stubs.
 * Timeline entries are operational data and must never be overwritten by imports.
 * No Firestore reads/writes in Sprint 2.
 */

import { collection } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { TimelineEntry } from "../types";

/** Firestore collection reference for Credit Control timeline entries. */
export const timelineCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.timeline
);

/**
 * TODO: Fetch timeline entries for a customer.
 * No Firestore read in this sprint.
 */
export async function getTimelineByCustomerId(
  customerId: string
): Promise<TimelineEntry[]> {
  void customerId;
  // TODO: implement when timeline sprint begins
  return [];
}

/**
 * TODO: Append a timeline entry.
 * No Firestore write in this sprint.
 */
export async function addTimelineEntry(
  entry: Omit<TimelineEntry, "id">
): Promise<string | null> {
  void entry;
  // TODO: implement when timeline sprint begins
  return null;
}
