/**
 * Live Notification Subscriber (Sprint C1).
 *
 * Platform Event Dispatcher → Notification Subscriber → Builder → Store → UI
 *
 * Passive only. Never triggers business actions.
 * Subscribe once. Deduplicate by platform event id. No polling.
 */

import type { PlatformEvent } from "../../platform/models/PlatformEvent";
import { registerPlatformEventHandler } from "../../platform/services/platformEventDispatcher";
import type { AppNotification, ModuleEvent } from "../models/NotificationTypes";
import { uid } from "../utils/filters";
import { buildLiveNotification, buildNotificationFromAction } from "./notificationBuilder";
import { mapPlatformEventToNotification } from "./eventNotificationMapper";
import { formatNotificationCopy } from "./notificationFormatter";
import { loadNotifications, upsertNotification } from "./notificationStore";
import {
  loadPreferences,
  resolveChannels,
} from "./preferencesService";
import { publishNotification } from "./realtimeBus";
import { evaluateWorkflow } from "./workflowEngine";

let started = false;
let unsubscribeHandler: (() => void) | null = null;

function alreadyNotified(platformEventId: string): boolean {
  return loadNotifications().some(
    (n) => n.metadata?.platformEventId === platformEventId
  );
}

function toModuleEvent(
  event: PlatformEvent,
  canonicalEventType: string
): ModuleEvent {
  return {
    id: event.id,
    source:
      event.module === "creditControl"
        ? "creditControl"
        : event.module === "payments"
          ? "payments"
          : event.module === "deliveries"
            ? "deliveries"
            : event.module === "returns"
              ? "returns"
              : event.module === "accountant"
                ? "accountant"
                : "platform",
    eventType: canonicalEventType,
    timestamp: event.timestamp,
    user: event.user,
    entity: event.entity,
    entityId: event.entityId,
    message: event.summary,
    payload: {
      customerId: event.customerId ?? null,
      customerName: event.customerName ?? null,
      platformEventType: event.eventType,
      platformEventId: event.id,
      ...(event.payload ?? {}),
    },
  };
}

/**
 * Handle one platform event — create at most one notification.
 */
export function handlePlatformEventForNotifications(
  event: PlatformEvent,
  userId = "default"
): AppNotification | null {
  try {
    if (!event?.id || alreadyNotified(event.id)) return null;

    const mapped = mapPlatformEventToNotification(event);
    if (!mapped) return null;

    const prefs = loadPreferences(userId);
    if (prefs.muted) return null;

    const channels = resolveChannels(prefs, mapped.type, mapped.source);
    if (!channels.inApp) return null;

    const formatted = formatNotificationCopy(mapped, event);
    const moduleEvent = toModuleEvent(event, mapped.canonicalEventType);

    // Prefer workflow rules when they match the canonical event type.
    const matches = evaluateWorkflow(moduleEvent);
    let draft: AppNotification | null = null;

    for (const match of matches) {
      for (const action of match.actions) {
        const built = buildNotificationFromAction({
          event: moduleEvent,
          rule: match.rule,
          action,
        });
        if (!built) continue;
        draft = {
          ...built,
          id: `ntf_pe_${event.id}`,
          type: built.type || mapped.type,
          source: mapped.source,
          priority: built.priority || mapped.priority,
          href: built.href ?? mapped.href,
          entity: built.entity ?? mapped.entity,
          entityId: built.entityId ?? mapped.entityId,
          metadata: {
            ...(built.metadata ?? {}),
            platformEventId: event.id,
            platformEventType: event.eventType,
            canonicalEventType: mapped.canonicalEventType,
            icon: mapped.icon,
            customerId: mapped.customerId,
            customerName: mapped.customerName,
            invoiceId: mapped.invoiceId,
          },
        };
        break;
      }
      if (draft) break;
    }

    if (!draft) {
      draft = buildLiveNotification({
        id: `ntf_pe_${event.id}`,
        type: formatted.type,
        source: mapped.source,
        title: formatted.title,
        body: formatted.description,
        priority: formatted.priority,
        createdAt: formatted.timestamp,
        href: mapped.href,
        entity: mapped.entity,
        entityId: mapped.entityId,
        metadata: {
          platformEventId: event.id,
          platformEventType: event.eventType,
          canonicalEventType: mapped.canonicalEventType,
          icon: formatted.icon,
          customerId: mapped.customerId,
          customerName: mapped.customerName,
          invoiceId: mapped.invoiceId,
          relatedCustomer: formatted.relatedCustomer,
          relatedInvoice: formatted.relatedInvoice,
          relatedModule: formatted.relatedModule,
        },
      });
    }

    // Race-safe re-check after build
    if (alreadyNotified(event.id)) return null;

    upsertNotification(draft);
    publishNotification(draft);
    return draft;
  } catch {
    return null;
  }
}

/**
 * Start the live subscriber once (idempotent).
 */
export function startNotificationSubscriber(userId = "default"): () => void {
  if (started && unsubscribeHandler) return unsubscribeHandler;

  unsubscribeHandler = registerPlatformEventHandler((event) => {
    void handlePlatformEventForNotifications(event, userId);
  });
  started = true;
  return unsubscribeHandler;
}

export function stopNotificationSubscriber(): void {
  if (unsubscribeHandler) {
    unsubscribeHandler();
    unsubscribeHandler = null;
  }
  started = false;
}

export function isNotificationSubscriberStarted(): boolean {
  return started;
}

/** @internal test helper */
export function __resetNotificationSubscriberForTests(): void {
  stopNotificationSubscriber();
  void uid;
}
