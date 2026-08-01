/**
 * Deliveries → Platform event publisher (Sprint B3).
 * Maps meaningful delivery actions to platform events. No business calculations.
 * Reuses the B1 Platform Event Dispatcher — does not create a second event system.
 */

import type { DeliveryEventType } from "../models/PlatformEvent";
import { publishPlatformEvent } from "./platformEventDispatcher";

export type DeliveriesPublishInput = {
  eventType: DeliveryEventType;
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

export function publishDeliveriesEvent(input: DeliveriesPublishInput): void {
  publishPlatformEvent({
    module: "deliveries",
    eventType: input.eventType,
    user: input.user,
    entity:
      input.entity ??
      (input.eventType.startsWith("driver.") ? "other" : "delivery"),
    entityId: input.entityId,
    customerId: input.customerId ?? null,
    customerName: input.customerName ?? null,
    summary: input.summary,
    payload: input.payload,
    oldValue: input.oldValue,
    newValue: input.newValue,
  });
}

export type DeliveryPublishMeta = {
  docId: string;
  invoice?: string | null;
  client?: string | null;
  customerName?: string | null;
  region?: string | null;
  status?: string | null;
  user?: string | null;
  collection?: string | null;
  driverId?: string | null;
  driverName?: string | null;
  previousDriverId?: string | null;
  previousDriverName?: string | null;
};

function basePayload(meta: DeliveryPublishMeta) {
  return {
    firestoreId: meta.docId,
    invoice: meta.invoice ?? null,
    region: meta.region ?? null,
    status: meta.status ?? null,
    collection: meta.collection ?? null,
    driverId: meta.driverId ?? null,
    driverName: meta.driverName ?? null,
  };
}

export function publishDeliveryCreated(meta: DeliveryPublishMeta): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  publishDeliveriesEvent({
    eventType: "delivery.created",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Delivery created · ${customerName || entityId}`,
    payload: basePayload(meta),
    newValue: { status: meta.status ?? "new" },
  });
}

export function publishDeliveryPdfGenerated(meta: DeliveryPublishMeta): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  publishDeliveriesEvent({
    eventType: "delivery.pdf.generated",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Delivery PDF · ${entityId}`,
    payload: basePayload(meta),
  });
}

export function publishDeliveryUpdated(
  meta: DeliveryPublishMeta & {
    summary?: string;
    oldStatus?: string | null;
    newStatus?: string | null;
  }
): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  publishDeliveriesEvent({
    eventType: "delivery.updated",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: meta.summary || `Delivery updated · ${entityId}`,
    payload: basePayload(meta),
    oldValue:
      meta.oldStatus != null ? { status: meta.oldStatus } : undefined,
    newValue:
      meta.newStatus != null ? { status: meta.newStatus } : undefined,
  });
}

export function publishDeliveryDeleted(meta: DeliveryPublishMeta): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  publishDeliveriesEvent({
    eventType: "delivery.deleted",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Delivery deleted · ${entityId}`,
    payload: basePayload(meta),
  });
}

export function publishDeliveryOpsSignature(meta: DeliveryPublishMeta): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  publishDeliveriesEvent({
    eventType: "delivery.signature.store",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Store/OPS signature · ${entityId}`,
    payload: basePayload(meta),
  });
  publishDeliveriesEvent({
    eventType: "delivery.started",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Delivery ready/started · ${entityId}`,
    payload: basePayload(meta),
    newValue: { status: meta.status ?? "ready" },
  });
}

export function publishDeliveryCustomerSignature(
  meta: DeliveryPublishMeta
): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  publishDeliveriesEvent({
    eventType: "delivery.signature.customer",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Customer signature · ${entityId}`,
    payload: basePayload(meta),
  });
  publishDeliveriesEvent({
    eventType: "delivery.completed",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Delivery completed · ${entityId}`,
    payload: basePayload(meta),
    newValue: { status: meta.status ?? "signed" },
  });
}

export function publishDeliveryFailed(meta: DeliveryPublishMeta): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  publishDeliveriesEvent({
    eventType: "delivery.failed",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Delivery failed · ${entityId}`,
    payload: basePayload(meta),
  });
}

export function publishDeliveryCancelled(meta: DeliveryPublishMeta): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  publishDeliveriesEvent({
    eventType: "delivery.cancelled",
    user: meta.user || "user",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Delivery cancelled · ${entityId}`,
    payload: basePayload(meta),
  });
}

export function publishDeliverySynced(meta: DeliveryPublishMeta): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  publishDeliveriesEvent({
    eventType: "delivery.synced",
    user: meta.user || "sync",
    entity: "delivery",
    entityId,
    customerName,
    summary: `Delivery synced · ${entityId}`,
    payload: basePayload(meta),
  });
}

/** Driver assignment lifecycle — call only after successful driver field writes. */
export function publishDriverAssignmentEvents(
  meta: DeliveryPublishMeta & {
    kind: "assigned" | "changed" | "removed" | "unassigned";
  }
): void {
  const customerName = meta.customerName ?? meta.client ?? null;
  const entityId = meta.invoice || meta.docId;
  const user = meta.user || "user";

  if (meta.kind === "assigned") {
    publishDeliveriesEvent({
      eventType: "delivery.assigned",
      user,
      entity: "delivery",
      entityId,
      customerName,
      summary: `Delivery assigned · ${meta.driverName || meta.driverId || entityId}`,
      payload: basePayload(meta),
    });
    publishDeliveriesEvent({
      eventType: "driver.assigned",
      user,
      entity: "other",
      entityId: meta.driverId || entityId,
      customerName,
      summary: `Driver assigned · ${meta.driverName || meta.driverId || ""}`,
      payload: basePayload(meta),
    });
    return;
  }

  if (meta.kind === "changed") {
    publishDeliveriesEvent({
      eventType: "delivery.assigned",
      user,
      entity: "delivery",
      entityId,
      customerName,
      summary: `Driver changed · ${meta.driverName || meta.driverId || entityId}`,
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
    publishDeliveriesEvent({
      eventType: "driver.changed",
      user,
      entity: "other",
      entityId: meta.driverId || entityId,
      customerName,
      summary: `Driver changed · ${meta.driverName || meta.driverId || ""}`,
      payload: basePayload(meta),
    });
    return;
  }

  // removed / unassigned
  publishDeliveriesEvent({
    eventType: "delivery.unassigned",
    user,
    entity: "delivery",
    entityId,
    customerName,
    summary: `Delivery unassigned · ${entityId}`,
    payload: basePayload(meta),
  });
  publishDeliveriesEvent({
    eventType: "driver.removed",
    user,
    entity: "other",
    entityId: meta.previousDriverId || meta.driverId || entityId,
    customerName,
    summary: `Driver removed · ${meta.previousDriverName || meta.driverName || ""}`,
    payload: basePayload(meta),
  });
}
