/**
 * In-memory realtime bus — future websocket / Firestore stream adapter.
 */

import type {
  AppNotification,
  NotificationListener,
  NotificationUnsubscribe,
} from "../models/NotificationTypes";

const listeners = new Set<NotificationListener>();

export function subscribeNotifications(
  listener: NotificationListener
): NotificationUnsubscribe {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function publishNotification(notification: AppNotification): void {
  for (const listener of listeners) {
    try {
      listener(notification);
    } catch {
      /* isolate */
    }
  }
}
