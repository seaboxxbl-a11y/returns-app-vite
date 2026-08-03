/**
 * Notification store — Firestore source of truth + localStorage offline cache.
 * Existing localStorage helpers retained (DO NOT remove).
 */

import type {
  AppNotification,
  NotificationStoreAdapter,
} from "../models/NotificationTypes";

const STORAGE_KEY = "sx_notifications_v1";
const MAX = 500;

let adapter: NotificationStoreAdapter | null = null;
/** In-memory mirror of Firestore (or offline cache). */
let memoryCache: AppNotification[] | null = null;

export function setNotificationStoreAdapter(
  next: NotificationStoreAdapter | null
): void {
  adapter = next;
}

function defaultLoad(): AppNotification[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AppNotification[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function defaultSave(items: AppNotification[]): void {
  const trimmed = items
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
}

/**
 * Apply remote Firestore snapshot → memory + offline cache.
 */
export function syncNotificationsFromRemote(items: AppNotification[]): void {
  const sorted = items
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX);
  memoryCache = sorted;
  defaultSave(sorted);
}

export function loadNotifications(): AppNotification[] {
  if (memoryCache) return memoryCache;
  if (adapter) {
    const result = adapter.load();
    if (result instanceof Promise) {
      console.warn("Async notification adapters should resolve before UI bind.");
      return defaultLoad();
    }
    memoryCache = result;
    return result;
  }
  const cached = defaultLoad();
  memoryCache = cached;
  return cached;
}

export function saveNotifications(items: AppNotification[]): void {
  memoryCache = items
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX);
  if (adapter) {
    void adapter.save(memoryCache);
  }
  defaultSave(memoryCache);
}

export function upsertNotification(item: AppNotification): AppNotification[] {
  const all = loadNotifications().filter((n) => n.id !== item.id);
  const next = [item, ...all];
  saveNotifications(next);
  return next;
}

export function replaceNotifications(items: AppNotification[]): void {
  saveNotifications(items);
}
