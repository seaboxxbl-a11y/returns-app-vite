/**
 * Activity timeline store — localStorage (Sprint C2).
 * Passive persistence only. No business logic.
 */

import type { ActivityTimelineEntry } from "../models/ActivityTimelineTypes";

const STORAGE_KEY = "sx_activity_timeline_v1";
const MAX = 2000;

const listeners = new Set<(entry: ActivityTimelineEntry) => void>();

function defaultLoad(): ActivityTimelineEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ActivityTimelineEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function defaultSave(items: ActivityTimelineEntry[]): void {
  const trimmed = items
    .slice()
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, MAX);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
}

export function loadActivityEntries(): ActivityTimelineEntry[] {
  return defaultLoad();
}

export function saveActivityEntries(items: ActivityTimelineEntry[]): void {
  defaultSave(items);
}

export function hasActivityForPlatformEvent(platformEventId: string): boolean {
  return loadActivityEntries().some((e) => e.platformEventId === platformEventId);
}

/**
 * Insert if platformEventId is new. Newest-first store.
 * Returns null when duplicate.
 */
export function upsertActivityEntry(
  entry: ActivityTimelineEntry
): ActivityTimelineEntry | null {
  const all = loadActivityEntries();
  if (all.some((e) => e.platformEventId === entry.platformEventId)) {
    return null;
  }
  const next = [entry, ...all];
  saveActivityEntries(next);
  for (const listener of Array.from(listeners)) {
    try {
      listener(entry);
    } catch {
      /* isolate */
    }
  }
  return entry;
}

export function replaceActivityEntries(items: ActivityTimelineEntry[]): void {
  saveActivityEntries(items);
}

export function clearActivityEntries(): void {
  saveActivityEntries([]);
}

export function subscribeActivityStore(
  listener: (entry: ActivityTimelineEntry) => void
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
