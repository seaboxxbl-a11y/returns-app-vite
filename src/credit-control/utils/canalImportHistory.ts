/**
 * Canal de Vente Import History (Sprint 3A.1).
 * Lightweight local audit log — does not change Firestore collections.
 */

import type { CanalDeVenteImportHistoryEntry } from "../types/canalDeVenteImport";

const STORAGE_KEY = "cc_canalDeVente_importHistory";
const MAX_ENTRIES = 30;

/** Read Canal de Vente import history (newest first). */
export function getCanalDeVenteImportHistory(): CanalDeVenteImportHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CanalDeVenteImportHistoryEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

/** Append a successful Canal de Vente import to history. */
export function appendCanalDeVenteImportHistory(
  entry: CanalDeVenteImportHistoryEntry
): void {
  try {
    const prev = getCanalDeVenteImportHistory();
    const next = [entry, ...prev].slice(0, MAX_ENTRIES);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota / private mode
  }
}
