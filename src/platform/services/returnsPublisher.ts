/**
 * Returns → Platform event publisher (Sprint B4).
 * Maps meaningful return actions to platform events. No business calculations.
 * Reuses the B1 Platform Event Dispatcher — does not create a second event system.
 */

import type { ReturnEventType } from "../models/PlatformEvent";
import { publishPlatformEvent } from "./platformEventDispatcher";

export type ReturnsPublishInput = {
  eventType: ReturnEventType;
  user?: string;
  entity?: string;
  entityId?: string;
  customerId?: string | null;
  customerName?: string | null;
  summary?: string;
  payload?: Record<string, string | number | boolean | null>;
  oldValue?: unknown;
  newValue?: unknown;
};

export function publishReturnsEvent(input: ReturnsPublishInput): void {
  publishPlatformEvent({
    module: "returns",
    eventType: input.eventType,
    user: input.user,
    entity:
      input.entity ??
      (input.eventType.startsWith("driver.") ? "other" : "return"),
    entityId: input.entityId,
    customerId: input.customerId ?? null,
    customerName: input.customerName ?? null,
    summary: input.summary,
    payload: input.payload,
    oldValue: input.oldValue,
    newValue: input.newValue,
  });
}

export type ReturnPublishMeta = {
  docId: string;
  returnId?: string | null;
  clientName?: string | null;
  invoiceNumber?: string | null;
  status?: string | null;
  user?: string | null;
  driverId?: string | null;
  driverName?: string | null;
  previousDriverId?: string | null;
  previousDriverName?: string | null;
  photoCount?: number | null;
  hasSignature?: boolean | null;
};

function entityId(meta: ReturnPublishMeta): string {
  return meta.returnId || meta.docId;
}

function basePayload(meta: ReturnPublishMeta) {
  return {
    firestoreId: meta.docId,
    returnId: meta.returnId ?? null,
    invoiceNumber: meta.invoiceNumber ?? null,
    status: meta.status ?? null,
    driverId: meta.driverId ?? null,
    driverName: meta.driverName ?? null,
  };
}

export function publishReturnCreated(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.created",
    user: meta.user || "user",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return created · ${meta.clientName || id}`,
    payload: basePayload(meta),
    newValue: { status: meta.status ?? null },
  });

  if (meta.photoCount != null && meta.photoCount > 0) {
    publishReturnsEvent({
      eventType: "return.photo.uploaded",
      user: meta.user || "user",
      entity: "return",
      entityId: id,
      customerName: meta.clientName ?? null,
      summary: `Return photos · ${meta.photoCount}`,
      payload: { ...basePayload(meta), photoCount: meta.photoCount },
    });
  }

  if (meta.hasSignature) {
    publishReturnsEvent({
      eventType: "return.signature",
      user: meta.user || "user",
      entity: "return",
      entityId: id,
      customerName: meta.clientName ?? null,
      summary: `Return signature · ${id}`,
      payload: basePayload(meta),
    });
  }
}

export function publishReturnUpdated(
  meta: ReturnPublishMeta & {
    summary?: string;
    oldStatus?: string | null;
    newStatus?: string | null;
  }
): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.updated",
    user: meta.user || "user",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: meta.summary || `Return updated · ${id}`,
    payload: basePayload(meta),
    oldValue: meta.oldStatus != null ? { status: meta.oldStatus } : undefined,
    newValue: meta.newStatus != null ? { status: meta.newStatus } : undefined,
  });
}

export function publishReturnDeleted(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.deleted",
    user: meta.user || "user",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return deleted · ${id}`,
    payload: basePayload(meta),
  });
}

export function publishReturnAssigned(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  const user = meta.user || "user";
  publishReturnsEvent({
    eventType: "return.assigned",
    user,
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return assigned · ${meta.driverName || meta.driverId || id}`,
    payload: basePayload(meta),
    newValue: { status: meta.status ?? "assigned" },
  });
  publishReturnsEvent({
    eventType: "driver.assigned",
    user,
    entity: "other",
    entityId: meta.driverId || id,
    customerName: meta.clientName ?? null,
    summary: `Driver assigned · ${meta.driverName || meta.driverId || ""}`,
    payload: basePayload(meta),
  });
}

export function publishReturnDriverChanged(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  const user = meta.user || "user";
  publishReturnsEvent({
    eventType: "return.assigned",
    user,
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return driver changed · ${meta.driverName || meta.driverId || id}`,
    payload: basePayload(meta),
    oldValue: {
      driverId: meta.previousDriverId ?? null,
      driverName: meta.previousDriverName ?? null,
    },
    newValue: {
      driverId: meta.driverId ?? null,
      driverName: meta.driverName ?? null,
    },
  });
  publishReturnsEvent({
    eventType: "driver.changed",
    user,
    entity: "other",
    entityId: meta.driverId || id,
    customerName: meta.clientName ?? null,
    summary: `Driver changed · ${meta.driverName || meta.driverId || ""}`,
    payload: basePayload(meta),
  });
}

export function publishReturnUnassigned(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  const user = meta.user || "user";
  publishReturnsEvent({
    eventType: "return.unassigned",
    user,
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return unassigned · ${id}`,
    payload: basePayload(meta),
  });
  publishReturnsEvent({
    eventType: "driver.removed",
    user,
    entity: "other",
    entityId: meta.previousDriverId || meta.driverId || id,
    customerName: meta.clientName ?? null,
    summary: `Driver removed · ${meta.previousDriverName || meta.driverName || ""}`,
    payload: basePayload(meta),
  });
}

export function publishReturnStarted(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.started",
    user: meta.user || "user",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return started · ${id}`,
    payload: basePayload(meta),
    newValue: { status: meta.status ?? null },
  });
}

export function publishReturnCompleted(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.completed",
    user: meta.user || "user",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return completed · ${id}`,
    payload: basePayload(meta),
    newValue: { status: meta.status ?? null },
  });
}

export function publishReturnFailed(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.failed",
    user: meta.user || "user",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return failed/rejected · ${id}`,
    payload: basePayload(meta),
    newValue: { status: meta.status ?? null },
  });
}

export function publishReturnCancelled(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.cancelled",
    user: meta.user || "user",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return cancelled · ${id}`,
    payload: basePayload(meta),
  });
}

export function publishReturnSignature(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.signature",
    user: meta.user || "user",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return signature · ${id}`,
    payload: basePayload(meta),
  });
}

export function publishReturnPdfGenerated(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.pdf.generated",
    user: meta.user || "user",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return PDF · ${id}`,
    payload: basePayload(meta),
  });
}

export function publishReturnSynced(meta: ReturnPublishMeta): void {
  const id = entityId(meta);
  publishReturnsEvent({
    eventType: "return.synced",
    user: meta.user || "sync",
    entity: "return",
    entityId: id,
    customerName: meta.clientName ?? null,
    summary: `Return synced · ${id}`,
    payload: basePayload(meta),
  });
}
