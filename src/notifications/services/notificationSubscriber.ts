/**
 * Live Notification Subscriber (Phase 2 — Smart Notification Engine).
 *
 * Platform Event Dispatcher → createNotification() → Store → UI
 * Plus Firestore onSnapshot on cc_collectionActivities for cross-session note alerts.
 *
 * Passive only. Never triggers business actions.
 * Deduplicate by platform event id / activity id. No full-list reload on each event.
 */

import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import type { PlatformEvent } from "../../platform/models/PlatformEvent";
import { registerPlatformEventHandler } from "../../platform/services/platformEventDispatcher";
import { resolveUserDisplayName } from "../../platform/services/userDisplayName";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "../../credit-control/services/collections";
import type { AppNotification } from "../models/NotificationTypes";
import {
  createNotification,
  invalidateNotificationPermissionCache,
  notificationExistsByDedupeKey,
  type NotificationLevel,
} from "./createNotification";
import { mapPlatformEventToNotification } from "./eventNotificationMapper";
import { startFirestoreNotificationsListener } from "./firestoreNotifications";

let started = false;
let unsubscribeHandler: (() => void) | null = null;
let unsubscribeFirestore: (() => void) | null = null;
let unsubscribeSharedNotifications: (() => void) | null = null;

function typeToLevel(
  type: AppNotification["type"] | string
): NotificationLevel {
  if (type === "critical") return "Critical";
  if (type === "warning") return "Warning";
  if (type === "success") return "Success";
  return "Information";
}

function auditActionLabel(eventType: string): string {
  const t = eventType.toLowerCase();
  if (t === "customer.note.created") return "Customer Note Created";
  if (t === "customer.note.updated") return "Customer Note Updated";
  if (t === "promise.created") return "Promise To Pay Created";
  if (t === "promise.updated") return "Promise To Pay Updated";
  if (t === "promise.broken") return "Promise Broken";
  if (t.includes("payment") && t.includes("allocat")) return "Payment Allocated";
  if (t === "invoice.paid" || t === "payment.created") return "Payment Received";
  if (t === "invoice.overdue") return "Invoice Overdue";
  if (t.startsWith("reminder")) return "Reminder Created";
  if (t === "customer.blocked") return "Customer Blocked";
  if (t === "customer.unblocked") return "Customer Unblocked";
  if (t === "return.created") return "Return Created";
  if (t.includes("return") && t.includes("approv")) return "Return Approved";
  if (t === "return.completed") return "Return Completed";
  if (t === "delivery.assigned") return "Delivery Assigned";
  if (t === "delivery.completed") return "Delivery Completed";
  if (t === "delivery.failed") return "Delivery Failed";
  if (t === "pickup.created") return "Pickup Created";
  if (t === "shipment.released") return "Shipment Released";
  if (t === "import.completed" || t === "sync.completed") return "Import Completed";
  if (t === "import.failed") return "Import Failed";
  if (t === "export.generated") return "Large Export Finished";
  return eventType;
}

/**
 * Handle one platform event — create at most one notification via createNotification().
 */
export async function handlePlatformEventForNotifications(
  event: PlatformEvent
): Promise<AppNotification | null> {
  try {
    const activityId =
      typeof event.payload?.activityId === "string"
        ? event.payload.activityId
        : null;
    const isUpdate = event.eventType.includes("updated");
    const dedupeKey = activityId
      ? isUpdate
        ? `activity_upd_${activityId}`
        : `activity_${activityId}`
      : event.id;

    if (notificationExistsByDedupeKey(dedupeKey) && !isUpdate) return null;

    const mapped = mapPlatformEventToNotification(event);
    if (!mapped) return null;

    const createdBy = event.user
      ? await resolveUserDisplayName(event.user)
      : "System";

    const invoice =
      mapped.invoiceId ||
      (typeof event.payload?.invoiceNumber === "string"
        ? event.payload.invoiceNumber
        : null);

    return await createNotification({
      dedupeKey,
      module:
        mapped.canonicalEventType.startsWith("customer.note")
          ? "Customer Timeline"
          : mapped.source,
      type: mapped.defaultTitle,
      title: mapped.defaultTitle,
      description: event.summary || mapped.defaultBody,
      customer: mapped.customerName,
      customerId: mapped.customerId,
      invoice,
      createdBy,
      priority: typeToLevel(mapped.type),
      href: mapped.href,
      openLabel: mapped.openLabel,
      entity: mapped.entity,
      entityId: mapped.entityId,
      timestamp: event.timestamp,
      metadata: {
        platformEventId: event.id,
        platformEventType: event.eventType,
        canonicalEventType: mapped.canonicalEventType,
        actionLabel: auditActionLabel(event.eventType),
        icon: mapped.icon,
        activityId,
      },
    });
  } catch {
    return null;
  }
}

const NOTE_ACTIVITY_TYPES = new Set([
  "Manual Note",
  "Phone Call",
  "Email Sent",
  "Payment Discussion",
  "Meeting",
  "Other",
  "Promise To Pay",
  "Broken Promise",
  "Reminder Sent",
  "Payment Received",
]);

/**
 * Firestore realtime listener for collection activities (cross-tab / cross-user notes).
 * Skips the initial snapshot to avoid flooding; only reacts to live adds/updates.
 */
function startCollectionActivityListener(): () => void {
  const q = query(
    collection(db, CREDIT_CONTROL_COLLECTIONS.collectionActivities),
    orderBy("createdAt", "desc"),
    limit(40)
  );

  let primed = false;
  return onSnapshot(
    q,
    (snap) => {
      if (!primed) {
        primed = true;
        return;
      }
      for (const change of snap.docChanges()) {
        if (change.type !== "added" && change.type !== "modified") continue;
        const data = change.doc.data() as Record<string, unknown>;
        if (data.deleted === true || data.isSystem === true) continue;
        const activityType =
          typeof data.activityType === "string" ? data.activityType : "";
        if (!NOTE_ACTIVITY_TYPES.has(activityType)) continue;

        const clientCode =
          typeof data.clientCode === "string" ? data.clientCode : "";
        if (!clientCode) continue;

        const note = typeof data.note === "string" ? data.note : "";
        const invoiceNumber =
          typeof data.invoiceNumber === "string" ? data.invoiceNumber : null;
        const createdBy =
          typeof data.createdBy === "string" ? data.createdBy : null;
        const isUpdate = change.type === "modified";
        const dedupeKey = isUpdate
          ? `activity_upd_${change.doc.id}`
          : `activity_${change.doc.id}`;

        void createNotification({
          dedupeKey,
          module: "Customer Timeline",
          type: isUpdate ? "Customer Note Updated" : "Customer Note Added",
          title: isUpdate ? "Customer Note Updated" : "Customer Note Added",
          description: note || activityType,
          customerId: clientCode,
          invoice: invoiceNumber,
          createdBy,
          priority: "Information",
          href: `/credit-control/customers/${encodeURIComponent(clientCode)}?tab=timeline`,
          openLabel: "Open Customer Timeline",
          entity: "customer",
          entityId: clientCode,
          timestamp:
            typeof data.createdAt === "string"
              ? data.createdAt
              : new Date().toISOString(),
          metadata: {
            activityId: change.doc.id,
            activityType,
            actionLabel: isUpdate
              ? "Customer Note Updated"
              : "Customer Note Created",
          },
        });
      }
    },
    (err) => {
      console.warn("collection activity notification listener error", err);
    }
  );
}

/**
 * Start the live subscriber once (idempotent).
 */
export function startNotificationSubscriber(): () => void {
  if (started && unsubscribeHandler) return unsubscribeHandler;

  invalidateNotificationPermissionCache();

  unsubscribeHandler = registerPlatformEventHandler((event) => {
    void handlePlatformEventForNotifications(event);
  });

  try {
    unsubscribeFirestore = startCollectionActivityListener();
  } catch (err) {
    console.warn("Failed to start collection activity listener", err);
    unsubscribeFirestore = null;
  }

  try {
    unsubscribeSharedNotifications = startFirestoreNotificationsListener();
  } catch (err) {
    console.warn("Failed to start Firestore notifications listener", err);
    unsubscribeSharedNotifications = null;
  }

  started = true;
  return () => {
    stopNotificationSubscriber();
  };
}

export function stopNotificationSubscriber(): void {
  if (unsubscribeHandler) {
    unsubscribeHandler();
    unsubscribeHandler = null;
  }
  if (unsubscribeFirestore) {
    unsubscribeFirestore();
    unsubscribeFirestore = null;
  }
  if (unsubscribeSharedNotifications) {
    unsubscribeSharedNotifications();
    unsubscribeSharedNotifications = null;
  }
  started = false;
}

export function isNotificationSubscriberStarted(): boolean {
  return started;
}

/** @internal test helper */
export function __resetNotificationSubscriberForTests(): void {
  stopNotificationSubscriber();
}
