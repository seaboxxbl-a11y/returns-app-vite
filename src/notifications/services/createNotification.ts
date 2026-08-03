/**
 * Reusable Notification Service — single entry point for all modules.
 *
 * Writes to Firestore `notifications` (shared). localStorage is offline cache only.
 * Does NOT change business/KPI/auth logic.
 */

import type {
  AppNotification,
  NotificationPriority,
  NotificationSource,
  NotificationType,
} from "../models/NotificationTypes";
import { hasPlatformPermission } from "../../utils/platformPermissions";
import { auth, db } from "../../firebase/firebaseConfig";
import { collection, getDocs, query, where } from "firebase/firestore";
import {
  resolveCurrentUserDisplayName,
  resolveUserDisplayName,
} from "../../platform/services/userDisplayName";
import { loadNotifications, upsertNotification } from "./notificationStore";
import { publishNotification } from "./realtimeBus";
import { uid } from "../utils/filters";
import {
  notificationExistsInFirestore,
  writeNotificationToFirestore,
} from "./firestoreNotifications";

/** Product levels → existing NotificationType */
export type NotificationLevel =
  | "Critical"
  | "Warning"
  | "Information"
  | "Success";

export type CreateNotificationInput = {
  /** Stable key for duplicate protection (required for dedupe). */
  dedupeKey: string;
  module: NotificationSource | string;
  type?: string;
  title: string;
  description: string;
  customer?: string | null;
  customerId?: string | null;
  invoice?: string | null;
  createdBy?: string | null;
  priority?: NotificationLevel | NotificationPriority;
  href?: string | null;
  openLabel?: string | null;
  entity?: string | null;
  entityId?: string | null;
  /** ISO timestamp; defaults to now (client). */
  timestamp?: string;
  metadata?: Record<string, string | number | boolean | null>;
};

function levelToType(
  level: NotificationLevel | NotificationPriority | undefined
): NotificationType {
  if (!level) return "information";
  const l = String(level).toLowerCase();
  if (l === "critical" || l === "urgent") return "critical";
  if (l === "warning" || l === "high") return "warning";
  if (l === "success") return "success";
  if (l === "low" || l === "normal") return "information";
  if (l === "information") return "information";
  return "information";
}

function levelToPriority(
  level: NotificationLevel | NotificationPriority | undefined
): NotificationPriority {
  if (!level) return "normal";
  const l = String(level).toLowerCase();
  if (l === "critical" || l === "urgent") return "urgent";
  if (l === "warning" || l === "high") return "high";
  if (l === "success" || l === "information" || l === "normal") return "normal";
  if (l === "low") return "low";
  return "normal";
}

function priorityFirestoreLabel(
  level: NotificationLevel | NotificationPriority | undefined
): string {
  const l = String(level || "Information");
  if (/critical|urgent/i.test(l)) return "Critical";
  if (/warning|high/i.test(l)) return "Warning";
  if (/success/i.test(l)) return "Success";
  return "Information";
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

function alreadyExistsLocal(dedupeKey: string): boolean {
  return loadNotifications().some(
    (n) =>
      n.metadata?.dedupeKey === dedupeKey ||
      n.id === dedupeKey ||
      n.metadata?.platformEventId === dedupeKey
  );
}

let cachedCanReceive: boolean | null = null;
let cachedCanReceiveAt = 0;

async function currentUserCanReceiveNotifications(): Promise<boolean> {
  const now = Date.now();
  if (cachedCanReceive != null && now - cachedCanReceiveAt < 30_000) {
    return cachedCanReceive;
  }
  const u = auth.currentUser;
  if (!u?.email) {
    cachedCanReceive = false;
    cachedCanReceiveAt = now;
    return false;
  }
  try {
    const q = query(
      collection(db, "users"),
      where("email", "==", u.email.toLowerCase())
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      cachedCanReceive = false;
    } else {
      cachedCanReceive = hasPlatformPermission(
        snap.docs[0].data(),
        "notificationCentre"
      );
    }
  } catch {
    cachedCanReceive = false;
  }
  cachedCanReceiveAt = now;
  return cachedCanReceive;
}

/**
 * Create one shared platform notification in Firestore (deduped).
 * Offline: writes to local cache immediately; syncs when online.
 */
export async function createNotification(
  input: CreateNotificationInput
): Promise<AppNotification | null> {
  const dedupeKey = (input.dedupeKey || "").trim();
  if (!dedupeKey) return null;

  if (alreadyExistsLocal(dedupeKey)) {
    try {
      if (await notificationExistsInFirestore(dedupeKey)) {
        const existing = loadNotifications().find(
          (n) => n.metadata?.dedupeKey === dedupeKey
        );
        return existing ?? null;
      }
    } catch {
      /* offline — fall through to local upsert */
    }
  }

  const createdByRaw = input.createdBy?.trim() || null;
  let createdBy = createdByRaw
    ? await resolveUserDisplayName(createdByRaw)
    : await resolveCurrentUserDisplayName();
  if (!createdBy || createdBy.includes("@")) createdBy = "Unknown User";

  const type = levelToType(input.priority);
  const priority = levelToPriority(input.priority);
  const source = toSource(String(input.module));
  const createdAt = input.timestamp || new Date().toISOString();
  const uid = auth.currentUser?.uid || "";

  const messageParts = [
    input.description,
    input.customer ? `Customer: ${input.customer}` : null,
    input.invoice ? `Invoice: ${input.invoice}` : null,
  ].filter(Boolean);
  const message = messageParts.join(" · ");

  const eventType =
    (typeof input.metadata?.canonicalEventType === "string"
      ? input.metadata.canonicalEventType
      : null) ||
    (typeof input.metadata?.platformEventType === "string"
      ? input.metadata.platformEventType
      : null) ||
    input.type ||
    input.title;

  // Optimistic offline cache (source of truth remains Firestore when online)
  const localDraft: AppNotification = {
    id: `ntf_${dedupeKey}`.replace(/[/\s.\\#?[\]$]/g, "_").slice(0, 120),
    type,
    source,
    title: input.title,
    body: [message, `Created by: ${createdBy}`].filter(Boolean).join(" · "),
    status: "unread",
    priority,
    createdAt,
    href: input.href ?? null,
    entity: input.entity ?? (input.customerId ? "customer" : null),
    entityId: input.entityId ?? input.customerId ?? input.invoice ?? null,
    metadata: {
      dedupeKey,
      module: String(input.module),
      notificationType: input.type ?? input.title,
      customer: input.customer ?? null,
      customerId: input.customerId ?? null,
      invoice: input.invoice ?? null,
      createdBy,
      createdByUid: uid || null,
      openLabel: input.openLabel ?? null,
      level: priorityFirestoreLabel(input.priority),
      eventType,
      ...(input.metadata ?? {}),
    },
  };

  try {
    const remote = await writeNotificationToFirestore({
      dedupeKey,
      title: input.title,
      message,
      module: String(input.module),
      createdBy,
      createdByUid: uid,
      priority: priorityFirestoreLabel(input.priority),
      deepLink: input.href ?? null,
      eventType: String(eventType),
      type,
      source,
      entity: localDraft.entity,
      entityId: localDraft.entityId,
      openLabel: input.openLabel ?? null,
      customer: input.customer ?? null,
      customerId: input.customerId ?? null,
      invoice: input.invoice ?? null,
      createdAt,
      metadata: localDraft.metadata,
    });

    const canReceive = await currentUserCanReceiveNotifications();
    if (remote && canReceive) {
      upsertNotification(remote);
      publishNotification(remote);
    } else if (!remote && canReceive) {
      /* duplicate remote — listener will sync */
    }
    return remote;
  } catch (err) {
    console.warn(
      "createNotification: Firestore write failed — using offline cache",
      err
    );
    const canReceive = await currentUserCanReceiveNotifications();
    if (canReceive) {
      upsertNotification(localDraft);
      publishNotification(localDraft);
      return localDraft;
    }
    return null;
  }
}

/** Sync duplicate check helper for subscribers. */
export function notificationExistsByDedupeKey(dedupeKey: string): boolean {
  return alreadyExistsLocal(dedupeKey);
}

/** Invalidate permission cache (e.g. after login). */
export function invalidateNotificationPermissionCache(): void {
  cachedCanReceive = null;
  cachedCanReceiveAt = 0;
}

/** @deprecated Prefer createNotification — kept for rare id generation. */
export function newNotificationId(prefix = "ntf"): string {
  return uid(prefix);
}

export const NotificationService = {
  create: createNotification,
  exists: notificationExistsByDedupeKey,
  invalidatePermissionCache: invalidateNotificationPermissionCache,
};
