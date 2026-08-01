/**
 * Notification service orchestration (Sprint A13).
 *
 * Module Event → Workflow Engine → Notification Builder → Store → UI
 */

import type {
  AppNotification,
  ModuleEvent,
  NotificationFilters,
  NotificationPreferences,
  NotificationQueryResult,
  NotificationStatus,
} from "../models/NotificationTypes";
import { applyNotificationFilters, uid } from "../utils/filters";
import { buildNotificationFromAction } from "./notificationBuilder";
import {
  loadNotifications,
  replaceNotifications,
  upsertNotification,
} from "./notificationStore";
import {
  loadPreferences,
  resolveChannels,
  savePreferences,
} from "./preferencesService";
import { publishNotification, subscribeNotifications } from "./realtimeBus";
import { buildSeedModuleEvents } from "./seedEvents";
import { evaluateWorkflow } from "./workflowEngine";

function wakeSnoozed(items: AppNotification[], now = new Date()): AppNotification[] {
  const nowIso = now.toISOString();
  let changed = false;
  const next = items.map((n) => {
    if (
      n.status === "snoozed" &&
      n.snoozedUntil &&
      n.snoozedUntil <= nowIso
    ) {
      changed = true;
      return { ...n, status: "unread" as const, snoozedUntil: null };
    }
    return n;
  });
  if (changed) replaceNotifications(next);
  return next;
}

export function queryNotifications(
  filters: NotificationFilters = {},
  userId = "default"
): NotificationQueryResult {
  const started = performance.now();
  void userId;
  const all = wakeSnoozed(loadNotifications());
  const items = applyNotificationFilters(all, filters).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const unreadCount = all.filter((n) => n.status === "unread").length;
  return {
    items,
    total: items.length,
    unreadCount,
    tookMs: Math.round(performance.now() - started),
  };
}

/**
 * Ingest a module event through the workflow engine.
 */
export function ingestModuleEvent(
  event: ModuleEvent,
  userId = "default"
): AppNotification[] {
  const prefs = loadPreferences(userId);
  const enriched: ModuleEvent = {
    ...event,
    id: event.id ?? uid("evt"),
    timestamp: event.timestamp ?? new Date().toISOString(),
  };

  const matches = evaluateWorkflow(enriched);
  const created: AppNotification[] = [];

  for (const match of matches) {
    for (const action of match.actions) {
      const draft = buildNotificationFromAction({
        event: enriched,
        rule: match.rule,
        action,
      });
      if (!draft) continue;

      const channels = resolveChannels(prefs, draft.type, draft.source);
      if (!channels.inApp) continue;

      upsertNotification(draft);
      publishNotification(draft);
      created.push(draft);
    }
  }

  return created;
}

export function ensureNotificationSeed(userId = "default"): void {
  if (loadNotifications().length > 0) return;
  for (const event of buildSeedModuleEvents()) {
    ingestModuleEvent(event, userId);
  }
}

export function resetNotificationDemo(userId = "default"): void {
  replaceNotifications([]);
  for (const event of buildSeedModuleEvents()) {
    ingestModuleEvent(event, userId);
  }
}

function patchStatus(
  id: string,
  status: NotificationStatus,
  extra: Partial<AppNotification> = {}
): AppNotification | null {
  const all = loadNotifications();
  const idx = all.findIndex((n) => n.id === id);
  if (idx < 0) return null;
  const now = new Date().toISOString();
  const updated: AppNotification = {
    ...all[idx],
    ...extra,
    status,
    readAt: status === "read" ? now : all[idx].readAt,
    dismissedAt: status === "dismissed" ? now : all[idx].dismissedAt,
    archivedAt: status === "archived" ? now : all[idx].archivedAt,
  };
  all[idx] = updated;
  replaceNotifications(all);
  return updated;
}

export function markNotificationRead(id: string): AppNotification | null {
  return patchStatus(id, "read");
}

export function markNotificationUnread(id: string): AppNotification | null {
  const all = loadNotifications();
  const idx = all.findIndex((n) => n.id === id);
  if (idx < 0) return null;
  const updated: AppNotification = {
    ...all[idx],
    status: "unread",
    readAt: null,
    snoozedUntil: null,
  };
  all[idx] = updated;
  replaceNotifications(all);
  return updated;
}

export function dismissNotification(id: string): AppNotification | null {
  return patchStatus(id, "dismissed");
}

export function archiveNotification(id: string): AppNotification | null {
  return patchStatus(id, "archived");
}

export function snoozeNotification(
  id: string,
  untilIso: string
): AppNotification | null {
  return patchStatus(id, "snoozed", { snoozedUntil: untilIso });
}

export function markAllNotificationsRead(): number {
  const all = loadNotifications();
  const now = new Date().toISOString();
  let count = 0;
  const next = all.map((n) => {
    if (n.status !== "unread" && n.status !== "snoozed") return n;
    count += 1;
    return { ...n, status: "read" as const, readAt: now, snoozedUntil: null };
  });
  replaceNotifications(next);
  return count;
}

export function getPreferences(userId = "default"): NotificationPreferences {
  return loadPreferences(userId);
}

export function updatePreferences(
  prefs: NotificationPreferences
): NotificationPreferences {
  savePreferences(prefs);
  return prefs;
}

export const NotificationService = {
  query: queryNotifications,
  ingest: ingestModuleEvent,
  ensureSeed: ensureNotificationSeed,
  resetDemo: resetNotificationDemo,
  markRead: markNotificationRead,
  markUnread: markNotificationUnread,
  dismiss: dismissNotification,
  archive: archiveNotification,
  snooze: snoozeNotification,
  markAllRead: markAllNotificationsRead,
  getPreferences,
  updatePreferences,
  subscribe: subscribeNotifications,
};

export {
  listWorkflowRules,
  toggleWorkflowRule,
  resetWorkflowRules,
  saveWorkflowRules,
} from "./workflowEngine";
export { subscribeNotifications } from "./realtimeBus";
export { setNotificationStoreAdapter } from "./notificationStore";
