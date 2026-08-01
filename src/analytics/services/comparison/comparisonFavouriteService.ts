/**
 * Comparison favourites — localStorage only (Sprint A7).
 * No Firestore in React; persistence stays in this service.
 */

import type { ComparisonFavourite } from "../../models/comparison/ComparisonFavourite";
import type { ComparisonRequest } from "../../models/comparison/ComparisonRequest";
import { cloneComparisonRequest } from "./comparisonSerializer";

const STORAGE_KEY = "ax_comparison_favourites_v1";

function uid(): string {
  return `fav_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function readAll(): ComparisonFavourite[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ComparisonFavourite[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(items: ComparisonFavourite[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function listComparisonFavourites(): ComparisonFavourite[] {
  return readAll().sort((a, b) => {
    if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function getComparisonFavourite(id: string): ComparisonFavourite | null {
  return readAll().find((f) => f.id === id) ?? null;
}

export function saveComparisonFavourite(
  name: string,
  request: ComparisonRequest,
  existingId?: string
): ComparisonFavourite {
  const now = new Date().toISOString();
  const items = readAll();
  if (existingId) {
    const idx = items.findIndex((f) => f.id === existingId);
    if (idx >= 0) {
      const updated: ComparisonFavourite = {
        ...items[idx],
        name: name.trim() || items[idx].name,
        request: cloneComparisonRequest(request),
        updatedAt: now,
      };
      items[idx] = updated;
      writeAll(items);
      return updated;
    }
  }
  const created: ComparisonFavourite = {
    id: uid(),
    name: name.trim() || request.name || "Untitled comparison",
    request: {
      ...cloneComparisonRequest(request),
      name: name.trim() || request.name,
    },
    createdAt: now,
    updatedAt: now,
    pinned: false,
  };
  items.unshift(created);
  writeAll(items);
  return created;
}

export function deleteComparisonFavourite(id: string): void {
  writeAll(readAll().filter((f) => f.id !== id));
}

export function togglePinComparisonFavourite(id: string): ComparisonFavourite | null {
  const items = readAll();
  const idx = items.findIndex((f) => f.id === id);
  if (idx < 0) return null;
  items[idx] = {
    ...items[idx],
    pinned: !items[idx].pinned,
    updatedAt: new Date().toISOString(),
  };
  writeAll(items);
  return items[idx];
}
