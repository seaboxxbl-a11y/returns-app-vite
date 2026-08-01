/**
 * Search history / favourites / pinned (Sprint A11).
 * localStorage only — no Firestore in React.
 */

import type { SavedSearch, SearchHistoryEntry } from "../models/SearchTypes";
import { uid } from "../utils/match";

const HISTORY_KEY = "sx_universal_search_history_v1";
const SAVED_KEY = "sx_universal_search_saved_v1";
const MAX_HISTORY = 40;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function listSearchHistory(): SearchHistoryEntry[] {
  return read<SearchHistoryEntry[]>(HISTORY_KEY, []).sort((a, b) =>
    b.ranAt.localeCompare(a.ranAt)
  );
}

export function pushSearchHistory(text: string, resultCount?: number): void {
  const trimmed = text.trim();
  if (!trimmed) return;
  const next = [
    {
      id: uid("sh"),
      text: trimmed,
      ranAt: new Date().toISOString(),
      resultCount,
    },
    ...listSearchHistory().filter(
      (h) => h.text.toLowerCase() !== trimmed.toLowerCase()
    ),
  ].slice(0, MAX_HISTORY);
  write(HISTORY_KEY, next);
}

export function clearSearchHistory(): void {
  write(HISTORY_KEY, []);
}

export function listSavedSearches(): SavedSearch[] {
  return read<SavedSearch[]>(SAVED_KEY, []).sort((a, b) => {
    if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
    if (!!b.favourite !== !!a.favourite) return b.favourite ? 1 : -1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function saveSearch(text: string): SavedSearch {
  const now = new Date().toISOString();
  const trimmed = text.trim();
  const items = listSavedSearches();
  const existing = items.find(
    (s) => s.text.toLowerCase() === trimmed.toLowerCase()
  );
  if (existing) {
    existing.updatedAt = now;
    existing.favourite = true;
    write(SAVED_KEY, items);
    return existing;
  }
  const created: SavedSearch = {
    id: uid("ss"),
    text: trimmed,
    favourite: true,
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };
  write(SAVED_KEY, [created, ...items]);
  return created;
}

export function togglePinSavedSearch(id: string): void {
  const items = listSavedSearches();
  const idx = items.findIndex((s) => s.id === id);
  if (idx < 0) return;
  items[idx] = {
    ...items[idx],
    pinned: !items[idx].pinned,
    updatedAt: new Date().toISOString(),
  };
  write(SAVED_KEY, items);
}

export function toggleFavouriteSavedSearch(id: string): void {
  const items = listSavedSearches();
  const idx = items.findIndex((s) => s.id === id);
  if (idx < 0) return;
  items[idx] = {
    ...items[idx],
    favourite: !items[idx].favourite,
    updatedAt: new Date().toISOString(),
  };
  write(SAVED_KEY, items);
}

export function deleteSavedSearch(id: string): void {
  write(
    SAVED_KEY,
    listSavedSearches().filter((s) => s.id !== id)
  );
}

export function listRecentSearches(limit = 8): string[] {
  return listSearchHistory()
    .slice(0, limit)
    .map((h) => h.text);
}
