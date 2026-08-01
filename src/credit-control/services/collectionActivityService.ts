/**
 * Collection Activity Timeline service (Sprint 10).
 *
 * Writes ONLY to cc_collectionActivities.
 * Never modifies invoices, customers, sync, matching, or reminder settings.
 */

import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../../firebase/firebaseConfig";
import type {
  CollectionActivity,
  CollectionActivityType,
} from "../types/collectionActivities";
import {
  CONTACT_ACTIVITY_TYPES,
  SYSTEM_ACTIVITY_TYPES,
} from "../types/collectionActivities";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import { publishCollectionActivityPlatformEvent } from "../../platform/services/creditControlPublisher";
import {
  computeReminders,
  getDefaultReminderSettings,
  loadAllReminderSettings,
} from "./reminderService";

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

function activitiesCol() {
  return collection(db, CREDIT_CONTROL_COLLECTIONS.collectionActivities);
}

function actorLabel(): string {
  const u = auth.currentUser;
  if (!u) return "system";
  return (u.email || u.displayName || u.uid || "unknown").trim() || "unknown";
}

function nowIso(): string {
  return new Date().toISOString();
}

export function mapCollectionActivity(
  id: string,
  data: Record<string, unknown>
): CollectionActivity {
  const activityType = (
    typeof data.activityType === "string" ? data.activityType : "Other"
  ) as CollectionActivityType;

  return {
    activityId: id,
    clientCode: typeof data.clientCode === "string" ? data.clientCode : "",
    invoiceNumber:
      typeof data.invoiceNumber === "string" && data.invoiceNumber.trim()
        ? data.invoiceNumber.trim()
        : null,
    activityType,
    createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
    createdBy: typeof data.createdBy === "string" ? data.createdBy : "",
    note: typeof data.note === "string" ? data.note : "",
    metadata:
      data.metadata && typeof data.metadata === "object"
        ? (data.metadata as Record<string, unknown>)
        : {},
    isSystem:
      typeof data.isSystem === "boolean"
        ? data.isSystem
        : SYSTEM_ACTIVITY_TYPES.has(activityType),
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : null,
    deleted: data.deleted === true,
    deletedAt: typeof data.deletedAt === "string" ? data.deletedAt : null,
    deletedBy: typeof data.deletedBy === "string" ? data.deletedBy : null,
  };
}

export function canEditManualActivity(activity: CollectionActivity): boolean {
  if (activity.deleted || activity.isSystem) return false;
  if (SYSTEM_ACTIVITY_TYPES.has(activity.activityType)) return false;
  const created = Date.parse(activity.createdAt);
  if (Number.isNaN(created)) return false;
  return Date.now() - created <= EDIT_WINDOW_MS;
}

/**
 * List activities for one Client Code (excludes soft-deleted by default).
 */
export async function listActivitiesForClient(
  clientCode: string,
  opts?: { includeDeleted?: boolean }
): Promise<CollectionActivity[]> {
  const code = clientCode.trim();
  if (!code) return [];

  const snap = await getDocs(
    query(activitiesCol(), where("clientCode", "==", code))
  );

  const rows = snap.docs.map((d) =>
    mapCollectionActivity(d.id, d.data() as Record<string, unknown>)
  );

  const filtered = opts?.includeDeleted
    ? rows
    : rows.filter((r) => !r.deleted);

  filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return filtered;
}

/**
 * Load all non-deleted activities (Workbench Last Activity / Last Contact).
 */
export async function listAllActivitiesLite(): Promise<
  Array<{
    clientCode: string;
    activityType: CollectionActivityType;
    createdAt: string;
    note: string;
  }>
> {
  const snap = await getDocs(activitiesCol());
  const out: Array<{
    clientCode: string;
    activityType: CollectionActivityType;
    createdAt: string;
    note: string;
  }> = [];
  for (const d of snap.docs) {
    const data = d.data() as Record<string, unknown>;
    if (data.deleted === true) continue;
    const clientCode =
      typeof data.clientCode === "string" ? data.clientCode.trim() : "";
    if (!clientCode) continue;
    const activityType = (
      typeof data.activityType === "string" ? data.activityType : "Other"
    ) as CollectionActivityType;
    out.push({
      clientCode,
      activityType,
      createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
      note: typeof data.note === "string" ? data.note : "",
    });
  }
  return out;
}

export type LastActivitySummary = {
  lastActivityType: string | null;
  lastActivityAt: string | null;
  lastContactAt: string | null;
};

export function buildLastActivityByClientCode(
  activities: Array<{
    clientCode: string;
    activityType: CollectionActivityType;
    createdAt: string;
  }>
): Map<string, LastActivitySummary> {
  const map = new Map<string, LastActivitySummary>();
  const sorted = [...activities].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  for (const a of sorted) {
    const code = a.clientCode.trim();
    if (!code) continue;
    let entry = map.get(code);
    if (!entry) {
      entry = {
        lastActivityType: null,
        lastActivityAt: null,
        lastContactAt: null,
      };
      map.set(code, entry);
    }
    if (!entry.lastActivityAt) {
      entry.lastActivityType = a.activityType;
      entry.lastActivityAt = a.createdAt;
    }
    if (
      !entry.lastContactAt &&
      CONTACT_ACTIVITY_TYPES.has(a.activityType)
    ) {
      entry.lastContactAt = a.createdAt;
    }
  }
  return map;
}

export type CreateManualActivityInput = {
  clientCode: string;
  activityType: CollectionActivityType;
  note: string;
  invoiceNumber?: string | null;
  metadata?: Record<string, unknown>;
};

export async function createManualActivity(
  input: CreateManualActivityInput
): Promise<CollectionActivity> {
  const clientCode = input.clientCode.trim();
  const note = input.note.trim();
  if (!clientCode) throw new Error("Client Code is required.");
  if (!input.activityType) throw new Error("Activity type is required.");
  if (!note) throw new Error("Note is required.");
  if (SYSTEM_ACTIVITY_TYPES.has(input.activityType)) {
    throw new Error("Cannot create system activity types manually.");
  }

  const createdAt = nowIso();
  const createdBy = actorLabel();
  const payload = {
    clientCode,
    invoiceNumber: input.invoiceNumber?.trim() || null,
    activityType: input.activityType,
    createdAt,
    createdBy,
    note,
    metadata: input.metadata ?? {},
    isSystem: false,
    updatedAt: null,
    deleted: false,
    deletedAt: null,
    deletedBy: null,
  };

  const ref = await addDoc(activitiesCol(), payload);
  const activity = mapCollectionActivity(ref.id, {
    ...payload,
    activityId: ref.id,
  });
  try {
    publishCollectionActivityPlatformEvent({
      clientCode: activity.clientCode,
      activityType: activity.activityType,
      note: activity.note,
      invoiceNumber: activity.invoiceNumber,
      createdBy: activity.createdBy,
    });
  } catch {
    /* platform fan-out best-effort */
  }
  return activity;
}

export async function updateManualActivity(
  activityId: string,
  patch: {
    note?: string;
    activityType?: CollectionActivityType;
    invoiceNumber?: string | null;
  }
): Promise<void> {
  const id = activityId.trim();
  if (!id) throw new Error("Activity id is required.");

  const ref = doc(db, CREDIT_CONTROL_COLLECTIONS.collectionActivities, id);
  const docSnap = await getDoc(ref);
  if (!docSnap.exists()) throw new Error("Activity not found.");
  const activity = mapCollectionActivity(
    docSnap.id,
    docSnap.data() as Record<string, unknown>
  );
  if (!canEditManualActivity(activity)) {
    throw new Error("This activity can no longer be edited.");
  }

  const updates: Record<string, unknown> = {
    updatedAt: nowIso(),
  };
  if (typeof patch.note === "string") {
    const note = patch.note.trim();
    if (!note) throw new Error("Note is required.");
    updates.note = note;
  }
  if (patch.activityType) {
    if (SYSTEM_ACTIVITY_TYPES.has(patch.activityType)) {
      throw new Error("Invalid activity type.");
    }
    updates.activityType = patch.activityType;
  }
  if (patch.invoiceNumber !== undefined) {
    updates.invoiceNumber = patch.invoiceNumber?.trim() || null;
  }

  await updateDoc(ref, updates);
}

export async function softDeleteActivity(activityId: string): Promise<void> {
  const id = activityId.trim();
  if (!id) throw new Error("Activity id is required.");
  const ref = doc(db, CREDIT_CONTROL_COLLECTIONS.collectionActivities, id);
  const docSnap = await getDoc(ref);
  if (!docSnap.exists()) throw new Error("Activity not found.");
  const activity = mapCollectionActivity(
    docSnap.id,
    docSnap.data() as Record<string, unknown>
  );
  if (activity.isSystem || SYSTEM_ACTIVITY_TYPES.has(activity.activityType)) {
    throw new Error("System events cannot be deleted.");
  }
  if (activity.deleted) return;

  await updateDoc(ref, {
    deleted: true,
    deletedAt: nowIso(),
    deletedBy: actorLabel(),
    updatedAt: nowIso(),
  });
}

/**
 * Create a system activity if an idempotency key is not already present
 * for this clientCode (writes ONLY cc_collectionActivities).
 */
export async function ensureSystemActivity(args: {
  clientCode: string;
  activityType: CollectionActivityType;
  note: string;
  invoiceNumber?: string | null;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
}): Promise<CollectionActivity | null> {
  const clientCode = args.clientCode.trim();
  if (!clientCode || !args.idempotencyKey) return null;

  const existing = await listActivitiesForClient(clientCode, {
    includeDeleted: true,
  });
  const found = existing.find(
    (a) =>
      typeof a.metadata?.idempotencyKey === "string" &&
      a.metadata.idempotencyKey === args.idempotencyKey
  );
  if (found) return found;

  const createdAt = nowIso();
  const payload = {
    clientCode,
    invoiceNumber: args.invoiceNumber?.trim() || null,
    activityType: args.activityType,
    createdAt,
    createdBy: "system",
    note: args.note.trim(),
    metadata: {
      ...(args.metadata ?? {}),
      idempotencyKey: args.idempotencyKey,
    },
    isSystem: true,
    updatedAt: null,
    deleted: false,
    deletedAt: null,
    deletedBy: null,
  };

  const ref = await addDoc(activitiesCol(), payload);
  const activity = mapCollectionActivity(ref.id, payload);
  try {
    publishCollectionActivityPlatformEvent({
      clientCode: activity.clientCode,
      activityType: activity.activityType,
      note: activity.note,
      invoiceNumber: activity.invoiceNumber,
      createdBy: activity.createdBy,
    });
  } catch {
    /* platform fan-out best-effort */
  }
  return activity;
}

/**
 * Derive + persist system timeline events from existing CC data
 * without modifying pending/import/reminder engines.
 */
export async function syncSystemActivitiesForCustomer(args: {
  clientCode: string;
  customerName: string;
  invoices: Array<{
    invoiceNumber: string;
    amount: number;
    dueDate: string | number | null;
    status: string;
    lastImportedAt?: string | null;
    importBatchId?: string | null;
  }>;
}): Promise<void> {
  const clientCode = args.clientCode.trim();
  const customerName = args.customerName.trim();
  if (!clientCode) return;

  const pendingSnap = await getDocs(
    collection(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers)
  );
  for (const d of pendingSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const name =
      typeof data.customerName === "string" ? data.customerName.trim() : "";
    if (!name || name.toLowerCase() !== customerName.toLowerCase()) continue;

    const st = typeof data.status === "string" ? data.status : "pending";
    const createdAt =
      typeof data.createdAt === "string"
        ? data.createdAt
        : typeof data.createdDate === "string"
          ? data.createdDate
          : null;

    await ensureSystemActivity({
      clientCode,
      activityType: "Pending Customer Created",
      note: `Pending customer record created for ${name}.`,
      idempotencyKey: `pending_created:${d.id}`,
      metadata: { pendingId: d.id, sourceCreatedAt: createdAt },
    });

    if (st !== "pending" && st !== "Pending") {
      await ensureSystemActivity({
        clientCode,
        activityType: "Pending Customer Resolved",
        note: `Pending customer resolved for ${name}.`,
        idempotencyKey: `pending_resolved:${d.id}`,
        metadata: { pendingId: d.id, status: st },
      });
    }
  }

  for (const inv of args.invoices) {
    const batch =
      inv.importBatchId?.trim() ||
      inv.lastImportedAt?.trim() ||
      inv.invoiceNumber;
    await ensureSystemActivity({
      clientCode,
      activityType: "Imported",
      note: `Invoice ${inv.invoiceNumber} imported / synchronized.`,
      invoiceNumber: inv.invoiceNumber,
      idempotencyKey: `imported:${inv.invoiceNumber}:${batch}`,
      metadata: {
        lastImportedAt: inv.lastImportedAt ?? null,
        importBatchId: inv.importBatchId ?? null,
      },
    });
  }

  const settingsMap = await loadAllReminderSettings();
  const settings =
    settingsMap.get(clientCode) ?? getDefaultReminderSettings(clientCode);
  const remindersToday = computeReminders({
    customers: [{ clientCode, customerName }],
    invoices: args.invoices.map((i) => ({
      invoiceNumber: i.invoiceNumber,
      clientCode,
      customerName,
      amount: i.amount,
      dueDate: i.dueDate,
      status: i.status,
    })),
    settingsByClientCode: new Map([[clientCode, settings]]),
    todayOnly: true,
  });

  const todayKey = new Date().toISOString().slice(0, 10);
  for (const r of remindersToday) {
    await ensureSystemActivity({
      clientCode,
      activityType: "Reminder Threshold Reached",
      note: `Reminder threshold reached (${r.reminderType}) for invoice ${r.invoiceNumber}.`,
      invoiceNumber: r.invoiceNumber,
      idempotencyKey: `reminder_threshold:${r.invoiceNumber}:${r.reminderType}:${todayKey}`,
      metadata: {
        reminderType: r.reminderType,
        priority: r.priority,
        day: todayKey,
      },
    });
  }
}
