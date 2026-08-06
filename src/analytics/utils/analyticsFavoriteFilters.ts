/**
 * Favourite filter presets — localStorage only (Analytics module).
 */

import type { ExecutiveDashboardFilters } from "../services/executiveDashboardService";

export type FavoriteFilter = {
  id: string;
  name: string;
  filters: ExecutiveDashboardFilters;
  savedAt: string;
};

const STORAGE_KEY = "seaboxx-analytics-favorite-filters";

function readAll(): FavoriteFilter[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FavoriteFilter[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(items: FavoriteFilter[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* ignore */
  }
}

export function listFavoriteFilters(): FavoriteFilter[] {
  return readAll().sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export function saveFavoriteFilter(
  name: string,
  filters: ExecutiveDashboardFilters
): FavoriteFilter {
  const item: FavoriteFilter = {
    id: `fav-${Date.now()}`,
    name: name.trim() || "Favourite",
    filters: structuredClone(filters),
    savedAt: new Date().toISOString(),
  };
  writeAll([item, ...readAll()].slice(0, 20));
  return item;
}

export function removeFavoriteFilter(id: string): void {
  writeAll(readAll().filter((f) => f.id !== id));
}
