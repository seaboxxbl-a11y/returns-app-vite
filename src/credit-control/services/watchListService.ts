/**
 * Credit Control — watch-list service stubs.
 * Depends only on types + collection constants. No Firestore reads/writes.
 */

import { collection } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import type { WatchListEntry } from "../types";

/** Firestore collection reference for watch-list entries. */
export const watchListsCollection = collection(
  db,
  CREDIT_CONTROL_COLLECTIONS.watchLists
);

/**
 * TODO: List watch-list entries (optionally for a user later).
 * No Firestore read yet.
 */
export async function listWatchListEntries(): Promise<WatchListEntry[]> {
  // TODO: implement when watch-list sprint begins
  return [];
}

/**
 * TODO: Add a customer to the watch list.
 * No Firestore write yet.
 */
export async function addWatchListEntry(
  entry: Omit<WatchListEntry, "id">
): Promise<string | null> {
  void entry;
  // TODO: implement when watch-list sprint begins
  return null;
}

/**
 * TODO: Remove a watch-list entry by id.
 * No Firestore write yet.
 */
export async function removeWatchListEntry(id: string): Promise<void> {
  void id;
  // TODO: implement when watch-list sprint begins
}
