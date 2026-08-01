/**
 * Notification store — localStorage (Sprint A13).
 * Future: swap via setNotificationStoreAdapter().
 */

import type {
  AppNotification,
  NotificationStoreAdapter,
} from "../models/NotificationTypes";

const STORAGE_KEY = "sx_notifications_v1";
const MAX = 500;

let adapter: NotificationStoreAdapter | null = null;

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

export function loadNotifications(): AppNotification[] {
  if (adapter) {
    const result = adapter.load();
    if (result instanceof Promise) {
      // Sync API for React A13 — adapters should be sync for localStorage
      console.warn("Async notification adapters should resolve before UI bind.");
      return defaultLoad();
    }
    return result;
  }
  return defaultLoad();
}

export function saveNotifications(items: AppNotification[]): void {
  if (adapter) {
    void adapter.save(items);
    return;
  }
  defaultSave(items);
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
