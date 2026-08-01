/**
 * Last Canal de Vente import status (local panel state).
 * Does not alter Credit Control master-data collections.
 */

import type { CanalDeVenteImportStatus } from "../types/canalDeVenteImport";

const STORAGE_KEY = "cc_canalDeVente_lastImportStatus";

/** Read last Canal de Vente import status for the Import Status panel. */
export function getCanalDeVenteImportStatus(): CanalDeVenteImportStatus | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CanalDeVenteImportStatus;
    if (
      typeof parsed?.lastImportAt !== "number" ||
      (parsed.status !== "success" && parsed.status !== "failed")
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Persist last Canal de Vente import status for the Import Status panel. */
export function setCanalDeVenteImportStatus(
  status: CanalDeVenteImportStatus
): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(status));
  } catch {
    // ignore quota / private mode
  }
}
