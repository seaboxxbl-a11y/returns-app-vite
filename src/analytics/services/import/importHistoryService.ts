/**
 * Import history service — architecture stub (Sprint A2).
 * In-memory placeholder only. No Firestore.
 */

import type { AnalyticsImportHistoryEntry } from "../../models/import";

const memoryHistory: AnalyticsImportHistoryEntry[] = [];

export async function listImportHistory(): Promise<AnalyticsImportHistoryEntry[]> {
  return [...memoryHistory];
}

/**
 * Record a history entry in memory for UI demos.
 * Does NOT write to Firestore.
 */
export async function recordImportHistory(
  entry: AnalyticsImportHistoryEntry
): Promise<void> {
  memoryHistory.unshift(entry);
  if (memoryHistory.length > 100) memoryHistory.length = 100;
}

export function clearImportHistoryMemory(): void {
  memoryHistory.length = 0;
}
