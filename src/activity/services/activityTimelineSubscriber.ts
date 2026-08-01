/**
 * Global Activity Timeline Subscriber (Sprint C2).
 *
 * Platform Event Dispatcher → ActivityTimelineSubscriber → Mapper → Store → UI
 *
 * Passive only. Never publishes events. Never triggers business actions.
 * Subscribe once. Deduplicate by platformEventId. No polling.
 */

import type { PlatformEvent } from "../../platform/models/PlatformEvent";
import { registerPlatformEventHandler } from "../../platform/services/platformEventDispatcher";
import type { ActivityTimelineEntry } from "../models/ActivityTimelineTypes";
import { mapPlatformEventToActivity } from "./activityTimelineMapper";
import {
  hasActivityForPlatformEvent,
  upsertActivityEntry,
} from "./activityTimelineStore";

let started = false;
let unsubscribeHandler: (() => void) | null = null;

/**
 * Handle one platform event — create at most one timeline entry.
 */
export function handlePlatformEventForActivity(
  event: PlatformEvent
): ActivityTimelineEntry | null {
  try {
    if (!event?.id || hasActivityForPlatformEvent(event.id)) return null;

    const mapped = mapPlatformEventToActivity(event);
    if (!mapped) return null;

    if (hasActivityForPlatformEvent(event.id)) return null;

    return upsertActivityEntry(mapped);
  } catch {
    return null;
  }
}

/**
 * Start the live activity subscriber once (idempotent).
 */
export function startActivityTimelineSubscriber(): () => void {
  if (started && unsubscribeHandler) return unsubscribeHandler;

  unsubscribeHandler = registerPlatformEventHandler((event) => {
    void handlePlatformEventForActivity(event);
  });
  started = true;
  return unsubscribeHandler;
}

export function stopActivityTimelineSubscriber(): void {
  if (unsubscribeHandler) {
    unsubscribeHandler();
    unsubscribeHandler = null;
  }
  started = false;
}

export function isActivityTimelineSubscriberStarted(): boolean {
  return started;
}
