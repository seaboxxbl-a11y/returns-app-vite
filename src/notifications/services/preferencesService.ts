/**
 * Per-user notification preferences (Sprint A13).
 */

import type {
  ChannelPreference,
  NotificationPreferences,
  NotificationSource,
  NotificationType,
} from "../models/NotificationTypes";

const PREFS_KEY = "sx_notification_preferences_v1";

const defaultChannel = (): ChannelPreference => ({
  inApp: true,
  email: false,
  whatsapp: false,
  sms: false,
});

export function defaultPreferences(userId = "default"): NotificationPreferences {
  return {
    userId,
    updatedAt: new Date().toISOString(),
    muted: false,
    byType: {},
    bySource: {},
    defaultChannels: defaultChannel(),
  };
}

export function loadPreferences(userId = "default"): NotificationPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaultPreferences(userId);
    const map = JSON.parse(raw) as Record<string, NotificationPreferences>;
    return map[userId] ?? defaultPreferences(userId);
  } catch {
    return defaultPreferences(userId);
  }
}

export function savePreferences(prefs: NotificationPreferences): void {
  let map: Record<string, NotificationPreferences> = {};
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) map = JSON.parse(raw) as Record<string, NotificationPreferences>;
  } catch {
    map = {};
  }
  map[prefs.userId] = { ...prefs, updatedAt: new Date().toISOString() };
  localStorage.setItem(PREFS_KEY, JSON.stringify(map));
}

export function resolveChannels(
  prefs: NotificationPreferences,
  type: NotificationType,
  source: NotificationSource
): ChannelPreference {
  if (prefs.muted) {
    return { inApp: false, email: false, whatsapp: false, sms: false };
  }
  return {
    ...prefs.defaultChannels,
    ...prefs.bySource[source],
    ...prefs.byType[type],
  };
}
