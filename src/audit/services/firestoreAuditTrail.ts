/**
 * Firestore persistence for shared Audit Trail.
 * Collection: `auditTrail` (NEW — does not touch existing collections).
 *
 * localStorage remains an offline cache only. Firestore is source of truth.
 */

import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type {
  AuditAction,
  AuditEntityKind,
  AuditEvent,
  AuditModule,
} from "../models/AuditTypes";
import { publishAuditEvent } from "./realtimeBus";
import {
  replaceStoredAuditEvents,
  syncAuditEventsFromRemote,
} from "./auditStore";

export const AUDIT_TRAIL_COLLECTION = "auditTrail";

export type FirestoreAuditDoc = {
  action: string;
  module: string;
  description: string;
  performedBy: string;
  performedByUid: string;
  createdAt: string;
  entityType: string;
  entityId: string;
  before: unknown;
  after: unknown;
  /** UI compatibility (additive). */
  entityLabel?: string;
  metadata?: Record<string, string | number | boolean | null>;
  auditAction?: string;
};

function toAuditAction(action: string): AuditAction {
  const known: AuditAction[] = [
    "create",
    "update",
    "delete",
    "view",
    "export",
    "import",
    "login",
    "logout",
    "search",
    "assign",
    "approve",
    "reject",
    "print",
    "run",
    "other",
  ];
  if (known.includes(action as AuditAction)) return action as AuditAction;
  return "other";
}

function toAuditModule(module: string): AuditModule {
  const known: AuditModule[] = [
    "payments",
    "deliveries",
    "returns",
    "creditControl",
    "accountant",
    "analytics",
    "reports",
    "exports",
    "search",
    "users",
    "authentication",
    "platform",
  ];
  if (known.includes(module as AuditModule)) return module as AuditModule;
  return "platform";
}

function toEntityKind(entityType: string): AuditEntityKind {
  const known: AuditEntityKind[] = [
    "customer",
    "invoice",
    "creditNote",
    "payment",
    "delivery",
    "return",
    "driver",
    "user",
    "report",
    "export",
    "search",
    "session",
    "other",
  ];
  if (known.includes(entityType as AuditEntityKind)) {
    return entityType as AuditEntityKind;
  }
  return "other";
}

export function mapFirestoreAuditToEvent(
  id: string,
  data: FirestoreAuditDoc
): AuditEvent {
  const performedBy =
    data.performedBy && !String(data.performedBy).includes("@")
      ? data.performedBy
      : "Unknown User";

  const actionLabel =
    typeof data.metadata?.actionLabel === "string"
      ? data.metadata.actionLabel
      : data.action;

  return {
    id,
    timestamp: data.createdAt || new Date().toISOString(),
    user: performedBy,
    action: toAuditAction(data.auditAction || "other"),
    module: toAuditModule(data.module || "platform"),
    entity: toEntityKind(data.entityType || "other"),
    entityId: data.entityId || id,
    entityLabel: data.entityLabel,
    oldValue: data.before,
    newValue: data.after,
    summary: data.description || actionLabel,
    metadata: {
      actionLabel: actionLabel || null,
      performedByUid: data.performedByUid || null,
      ...(data.metadata ?? {}),
    },
  };
}

export type WriteAuditInput = {
  id?: string;
  action: string;
  module: string;
  description: string;
  performedBy: string;
  performedByUid: string;
  createdAt?: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  entityLabel?: string;
  auditAction?: AuditAction;
  metadata?: Record<string, string | number | boolean | null>;
};

export async function writeAuditToFirestore(
  input: WriteAuditInput
): Promise<AuditEvent> {
  const id =
    input.id ||
    `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const createdAt = input.createdAt || new Date().toISOString();
  const payload: FirestoreAuditDoc = {
    action: input.action,
    module: input.module,
    description: input.description,
    performedBy: input.performedBy || "Unknown User",
    performedByUid: input.performedByUid || "",
    createdAt,
    entityType: input.entityType,
    entityId: input.entityId,
    before: input.before ?? null,
    after: input.after ?? null,
    entityLabel: input.entityLabel,
    auditAction: input.auditAction,
    metadata: input.metadata ?? {},
  };

  await setDoc(doc(db, AUDIT_TRAIL_COLLECTION, id), payload, { merge: true });
  return mapFirestoreAuditToEvent(id, payload);
}

let firestoreUnsub: Unsubscribe | null = null;

export function startFirestoreAuditTrailListener(): () => void {
  if (firestoreUnsub) return () => stopFirestoreAuditTrailListener();

  const q = query(
    collection(db, AUDIT_TRAIL_COLLECTION),
    orderBy("createdAt", "desc"),
    limit(2000)
  );

  firestoreUnsub = onSnapshot(
    q,
    (snap) => {
      const events = snap.docs.map((d) =>
        mapFirestoreAuditToEvent(d.id, d.data() as FirestoreAuditDoc)
      );
      syncAuditEventsFromRemote(events);
      if (events[0]) publishAuditEvent(events[0]);
      else replaceStoredAuditEvents([]);
    },
    (err) => {
      console.warn(
        "auditTrail Firestore listener error (check security rules for collection `auditTrail`):",
        err
      );
    }
  );

  return () => stopFirestoreAuditTrailListener();
}

export function stopFirestoreAuditTrailListener(): void {
  if (firestoreUnsub) {
    firestoreUnsub();
    firestoreUnsub = null;
  }
}
