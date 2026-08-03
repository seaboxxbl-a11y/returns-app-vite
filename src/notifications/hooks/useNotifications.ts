/**
 * Notification centre hook — Firestore realtime + offline cache.
 * Appends live updates without full page refresh.
 */

import { useCallback, useEffect, useState } from "react";
import type {
  AppNotification,
  NotificationFilters,
} from "../models/NotificationTypes";
import {
  archiveNotification,
  dismissNotification,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationUnread,
  queryNotifications,
  snoozeNotification,
  subscribeNotifications,
} from "../services/notificationService";
import { startNotificationSubscriber } from "../services/notificationSubscriber";

const DEFAULT: NotificationFilters = {
  preset: "thisMonth",
  unreadOnly: false,
  criticalOnly: false,
};

export function useNotifications(initial?: NotificationFilters) {
  const [filters, setFilters] = useState<NotificationFilters>(
    initial ?? DEFAULT
  );
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tookMs, setTookMs] = useState(0);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(
    (next?: NotificationFilters) => {
      const f = next ?? filters;
      setLoading(true);
      const result = queryNotifications(f);
      setItems(result.items);
      setUnreadCount(result.unreadCount);
      setTookMs(result.tookMs);
      setLoading(false);
    },
    [filters]
  );

  useEffect(() => {
    startNotificationSubscriber();
  }, []);

  useEffect(() => {
    reload(filters);
  }, [filters, reload]);

  useEffect(() => {
    return subscribeNotifications(() => {
      // Firestore snapshot may replace the whole cache — re-query filtered view
      const result = queryNotifications(filters);
      setItems(result.items);
      setUnreadCount(result.unreadCount);
      setTookMs(result.tookMs);
      setLoading(false);
    });
  }, [filters]);

  const updateFilters = useCallback((patch: Partial<NotificationFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  return {
    filters,
    setFilters,
    updateFilters,
    items,
    unreadCount,
    tookMs,
    loading,
    reload,
    markRead: (id: string) => {
      markNotificationRead(id);
      reload();
    },
    markUnread: (id: string) => {
      markNotificationUnread(id);
      reload();
    },
    dismiss: (id: string) => {
      dismissNotification(id);
      reload();
    },
    archive: (id: string) => {
      archiveNotification(id);
      reload();
    },
    snooze: (id: string, hours = 4) => {
      const until = new Date(Date.now() + hours * 3600_000).toISOString();
      snoozeNotification(id, until);
      reload();
    },
    markAllRead: () => {
      markAllNotificationsRead();
      reload();
    },
  };
}
