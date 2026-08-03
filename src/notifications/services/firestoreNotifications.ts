/**
 * Firestore persistence for shared platform notifications.
 * Collection: `notifications` (NEW — does not touch existing collections).
 *
 * localStorage remains an offline cache only. Firestore is source of truth.
 */

import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { auth, db } from "../../firebase/firebaseConfig";
import type {
  AppNotification,
  NotificationPriority,
  NotificationSource,
  NotificationStatus,
  NotificationType,
} from "../models/NotificationTypes";
import {
  publishNotification,
} from "./realtimeBus";
import {
  replaceNotifications,
  syncNotificationsFromRemote,
} from "./notificationStore";

export const NOTIFICATIONS_COLLECTION = "notifications";

export type FirestoreNotificationDoc = {
  title: string;
  message: string;
  module: string;
  createdAt: string;
  createdBy: string;
  createdByUid: string;
  priority: string;
  status: string;
  readBy: string[];
  deepLink: string | null;
  eventType: string;
  dedupeKey: string;
  /** UI compatibility fields (additive). */
  type?: string;
  source?: string;
  entity?: string | null;
  entityId?: string | null;
  openLabel?: string | null;
  customer?: string | null;
  customerId?: string | null;
  invoice?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
};

function stableDocId(dedupeKey: string): string {
  const safe = dedupeKey
    .trim()
    .replace(/[/\s.\\#?[\]$]/g, "_")
    .slice(0, 700);
  return safe || `ntf_${Date.now().toString(36)}`;
}

function priorityLabel(
  priority: NotificationPriority | string | undefined
): string {
  const p = String(priority || "normal").toLowerCase();
  if (p === "critical" || p === "urgent") return "Critical";
  if (p === "warning" || p === "high") return "Warning";
  if (p === "success") return "Success";
  return "Information";
}

function labelToType(label: string): NotificationType {
  const l = label.toLowerCase();
  if (l === "critical") return "critical";
  if (l === "warning") return "warning";
  if (l === "success") return "success";
  return "information";
}

function labelToPriority(label: string): NotificationPriority {
  const l = label.toLowerCase();
  if (l === "critical") return "urgent";
  if (l === "warning") return "high";
  if (l === "success") return "normal";
  return "normal";
}

function toSource(module: string): NotificationSource {
  const m = module.toLowerCase();
  if (m.includes("payment")) return "payments";
  if (m.includes("deliver")) return "deliveries";
  if (m.includes("return")) return "returns";
  if (m.includes("credit") || m.includes("customer") || m.includes("timeline"))
    return "creditControl";
  if (m.includes("account")) return "accountant";
  if (m.includes("analytic")) return "analytics";
  if (m.includes("report")) return "reports";
  if (m.includes("export")) return "exports";
  if (m.includes("audit")) return "auditTrail";
  return "platform";
}

export function mapFirestoreDocToAppNotification(
  id: string,
  data: FirestoreNotificationDoc,
  currentUid?: string | null
): AppNotification {
  const uid = currentUid ?? auth.currentUser?.uid ?? "";
  const readBy = Array.isArray(data.readBy) ? data.readBy.map(String) : [];
  const isRead = uid ? readBy.includes(uid) : false;
  const rawStatus = String(data.status || "unread").toLowerCase();
  let status: NotificationStatus = isRead ? "read" : "unread";
  if (rawStatus === "dismissed") status = "dismissed";
  if (rawStatus === "archived") status = "archived";
  if (rawStatus === "snoozed") status = "snoozed";

  const priorityLabelValue = data.priority || "Information";
  const createdBy =
    data.createdBy && !data.createdBy.includes("@")
      ? data.createdBy
      : "Unknown User";

  return {
    id,
    type: (data.type as NotificationType) || labelToType(priorityLabelValue),
    source: (data.source as NotificationSource) || toSource(data.module || ""),
    title: data.title || "",
    body: data.message || "",
    status,
    priority: labelToPriority(priorityLabelValue),
    createdAt: data.createdAt || new Date().toISOString(),
    readAt: isRead ? data.createdAt : null,
    href: data.deepLink ?? null,
    entity: data.entity ?? null,
    entityId: data.entityId ?? null,
    metadata: {
      dedupeKey: data.dedupeKey,
      module: data.module,
      eventType: data.eventType,
      createdBy,
      createdByUid: data.createdByUid || null,
      openLabel: data.openLabel ?? null,
      customer: data.customer ?? null,
      customerId: data.customerId ?? null,
      invoice: data.invoice ?? null,
      level: priorityLabelValue,
      readByCount: readBy.length,
      ...(data.metadata ?? {}),
    },
  };
}

export type WriteNotificationInput = {
  dedupeKey: string;
  title: string;
  message: string;
  module: string;
  createdBy: string;
  createdByUid: string;
  priority: string;
  deepLink?: string | null;
  eventType: string;
  type?: NotificationType;
  source?: NotificationSource;
  entity?: string | null;
  entityId?: string | null;
  openLabel?: string | null;
  customer?: string | null;
  customerId?: string | null;
  invoice?: string | null;
  createdAt?: string;
  metadata?: Record<string, string | number | boolean | null>;
};

/**
 * Upsert a shared notification document. Deduped by dedupeKey (doc id).
 * Returns the AppNotification view for the current user, or null if unchanged duplicate.
 */
export async function writeNotificationToFirestore(
  input: WriteNotificationInput
): Promise<AppNotification | null> {
  const dedupeKey = input.dedupeKey.trim();
  if (!dedupeKey) return null;

  const id = stableDocId(dedupeKey);
  const ref = doc(db, NOTIFICATIONS_COLLECTION, id);
  const existing = await getDoc(ref);
  const createdAt = input.createdAt || new Date().toISOString();
  const priority = priorityLabel(input.priority);

  if (existing.exists()) {
    const prev = existing.data() as FirestoreNotificationDoc;
    if (
      prev.title === input.title &&
      prev.message === input.message &&
      (prev.deepLink ?? null) === (input.deepLink ?? null)
    ) {
      return mapFirestoreDocToAppNotification(id, prev);
    }
  }

  const payload: FirestoreNotificationDoc = {
    title: input.title,
    message: input.message,
    module: input.module,
    createdAt: existing.exists()
      ? String((existing.data() as FirestoreNotificationDoc).createdAt || createdAt)
      : createdAt,
    createdBy: input.createdBy || "Unknown User",
    createdByUid: input.createdByUid || "",
    priority,
    status: existing.exists()
      ? String((existing.data() as FirestoreNotificationDoc).status || "unread")
      : "unread",
    readBy: existing.exists()
      ? Array.isArray((existing.data() as FirestoreNotificationDoc).readBy)
        ? (existing.data() as FirestoreNotificationDoc).readBy
        : []
      : [],
    deepLink: input.deepLink ?? null,
    eventType: input.eventType,
    dedupeKey,
    type: input.type,
    source: input.source,
    entity: input.entity ?? null,
    entityId: input.entityId ?? null,
    openLabel: input.openLabel ?? null,
    customer: input.customer ?? null,
    customerId: input.customerId ?? null,
    invoice: input.invoice ?? null,
    metadata: input.metadata ?? {},
  };

  await setDoc(ref, payload, { merge: true });
  return mapFirestoreDocToAppNotification(id, payload);
}

export async function markNotificationReadInFirestore(
  id: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !id) return;
  const ref = doc(db, NOTIFICATIONS_COLLECTION, id);
  await updateDoc(ref, {
    readBy: arrayUnion(uid),
  });
}

export async function markNotificationUnreadInFirestore(
  id: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !id) return;
  const ref = doc(db, NOTIFICATIONS_COLLECTION, id);
  await updateDoc(ref, {
    readBy: arrayRemove(uid),
  });
}

export async function markAllNotificationsReadInFirestore(
  ids: string[]
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  await Promise.all(
    ids.map((id) =>
      updateDoc(doc(db, NOTIFICATIONS_COLLECTION, id), {
        readBy: arrayUnion(uid),
      }).catch(() => undefined)
    )
  );
}

export async function patchNotificationStatusInFirestore(
  id: string,
  status: NotificationStatus
): Promise<void> {
  if (!id) return;
  const ref = doc(db, NOTIFICATIONS_COLLECTION, id);
  await updateDoc(ref, { status });
}

let firestoreUnsub: Unsubscribe | null = null;

/**
 * Start realtime listener on `notifications` (newest first).
 * Updates offline cache + in-memory store + realtime bus.
 */
export function startFirestoreNotificationsListener(): () => void {
  if (firestoreUnsub) return () => stopFirestoreNotificationsListener();

  const q = query(
    collection(db, NOTIFICATIONS_COLLECTION),
    orderBy("createdAt", "desc"),
    limit(500)
  );

  firestoreUnsub = onSnapshot(
    q,
    (snap) => {
      const uid = auth.currentUser?.uid ?? null;
      const items = snap.docs.map((d) =>
        mapFirestoreDocToAppNotification(
          d.id,
          d.data() as FirestoreNotificationDoc,
          uid
        )
      );
      syncNotificationsFromRemote(items);
      // Notify UI subscribers (append/reload hooks)
      if (items[0]) publishNotification(items[0]);
      else replaceNotifications([]);
    },
    (err) => {
      console.warn(
        "notifications Firestore listener error (check security rules for collection `notifications`):",
        err
      );
    }
  );

  return () => stopFirestoreNotificationsListener();
}

export function stopFirestoreNotificationsListener(): void {
  if (firestoreUnsub) {
    firestoreUnsub();
    firestoreUnsub = null;
  }
}

export async function notificationExistsInFirestore(
  dedupeKey: string
): Promise<boolean> {
  const id = stableDocId(dedupeKey);
  const snap = await getDoc(doc(db, NOTIFICATIONS_COLLECTION, id));
  return snap.exists();
}
