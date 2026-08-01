/**
 * Credit Control → Platform event publisher (Sprint B1).
 * Maps meaningful CC actions to platform events. No business calculations.
 */

import type { CreditControlEventType } from "../models/PlatformEvent";
import { publishPlatformEvent } from "./platformEventDispatcher";

export type CreditControlPublishInput = {
  eventType: CreditControlEventType;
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

function fieldStr(
  data: Record<string, unknown> | undefined,
  key: string
): string | null {
  if (!data) return null;
  const v = data[key];
  return typeof v === "string" ? v : null;
}

function fieldNum(
  data: Record<string, unknown> | undefined,
  key: string
): number | null {
  if (!data) return null;
  const v = data[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function publishCreditControlEvent(input: CreditControlPublishInput): void {
  publishPlatformEvent({
    module: "creditControl",
    eventType: input.eventType,
    user: input.user,
    entity:
      input.entity ??
      (input.eventType.startsWith("customer.")
        ? "customer"
        : input.eventType.startsWith("promise.")
          ? "other"
          : input.eventType === "sync.completed"
            ? "other"
            : "invoice"),
    entityId: input.entityId,
    customerId: input.customerId ?? null,
    customerName: input.customerName ?? null,
    summary: input.summary,
    payload: input.payload,
    oldValue: input.oldValue,
    newValue: input.newValue,
  });
}

/** After Relevé sync commit — emit create / settle / reopen / credit note events. */
export function publishReleveSyncPlatformEvents(plan: {
  importedBy?: string;
  importBatchId?: string;
  invoicesCreated: number;
  invoicesSettled: number;
  invoicesReopened: number;
  ops?: Array<{
    kind: string;
    action?: string;
    data?: Record<string, unknown>;
    previous?: Record<string, unknown>;
  }>;
}): void {
  const user = plan.importedBy || "import";
  const batch = plan.importBatchId || "";

  publishCreditControlEvent({
    eventType: "sync.completed",
    user,
    entity: "other",
    entityId: batch || "releve-sync",
    summary: `Relevé sync · created ${plan.invoicesCreated}, settled ${plan.invoicesSettled}, reopened ${plan.invoicesReopened}`,
    payload: {
      invoicesCreated: plan.invoicesCreated,
      invoicesSettled: plan.invoicesSettled,
      invoicesReopened: plan.invoicesReopened,
      importBatchId: batch,
    },
  });

  for (const op of plan.ops ?? []) {
    const data = op.data ?? {};
    const invoiceNumber = fieldStr(data, "invoiceNumber") ?? "";
    const clientCode = fieldStr(data, "clientCode");
    const customerName = fieldStr(data, "customerName");
    const documentType = fieldStr(data, "documentType") ?? "";
    const isCreditNote =
      /^r/i.test(invoiceNumber) || /credit/i.test(documentType);

    if (op.kind === "create" && invoiceNumber) {
      publishCreditControlEvent({
        eventType: isCreditNote ? "invoice.credit_note" : "invoice.created",
        user,
        entity: "invoice",
        entityId: invoiceNumber,
        customerId: clientCode,
        customerName,
        summary: isCreditNote
          ? `Credit note ${invoiceNumber} created`
          : `Invoice ${invoiceNumber} created`,
        newValue: {
          status: fieldStr(data, "status"),
          amount: fieldNum(data, "amount"),
        },
        payload: { importBatchId: batch },
      });
    }

    if (op.kind === "status" && op.action === "settle" && invoiceNumber) {
      publishCreditControlEvent({
        eventType: "invoice.paid",
        user,
        entity: "invoice",
        entityId: invoiceNumber,
        customerId: clientCode,
        customerName,
        summary: `Invoice ${invoiceNumber} settled (paid)`,
        oldValue: op.previous
          ? { status: fieldStr(op.previous, "status") }
          : undefined,
        newValue: { status: "Settled" },
        payload: { importBatchId: batch },
      });
    }

    if (op.kind === "status" && op.action === "reopen" && invoiceNumber) {
      publishCreditControlEvent({
        eventType: "invoice.edited",
        user,
        entity: "invoice",
        entityId: invoiceNumber,
        customerId: clientCode,
        customerName,
        summary: `Invoice ${invoiceNumber} reopened`,
        oldValue: op.previous
          ? { status: fieldStr(op.previous, "status") }
          : undefined,
        newValue: { status: fieldStr(data, "status") ?? "Outstanding" },
        payload: { importBatchId: batch },
      });
    }
  }
}

/** Map collection activity types to platform events. */
export function publishCollectionActivityPlatformEvent(activity: {
  clientCode: string;
  activityType: string;
  note: string;
  invoiceNumber?: string | null;
  createdBy?: string;
}): void {
  const user = activity.createdBy || "user";
  const invoiceNumber = activity.invoiceNumber?.trim() || undefined;
  const note = activity.note || "";
  const type = activity.activityType;

  if (type === "Reminder Sent" || type === "Reminder Threshold Reached") {
    publishCreditControlEvent({
      eventType:
        type === "Reminder Threshold Reached"
          ? "invoice.overdue"
          : "reminder.sent",
      user,
      entity: invoiceNumber ? "invoice" : "customer",
      entityId: invoiceNumber || activity.clientCode,
      customerId: activity.clientCode,
      summary: note || `${type} · ${activity.clientCode}`,
    });
    return;
  }

  if (type === "Email Sent" && /legal/i.test(note)) {
    publishCreditControlEvent({
      eventType: "legal.notice.sent",
      user,
      entity: invoiceNumber ? "invoice" : "customer",
      entityId: invoiceNumber || activity.clientCode,
      customerId: activity.clientCode,
      summary: note || `Legal notice · ${activity.clientCode}`,
    });
    return;
  }

  if (type === "Payment Received") {
    publishCreditControlEvent({
      eventType: /partial/i.test(note)
        ? "invoice.partial_payment"
        : "invoice.paid",
      user,
      entity: "invoice",
      entityId: invoiceNumber || activity.clientCode,
      customerId: activity.clientCode,
      summary: note || `Payment received · ${activity.clientCode}`,
    });
    return;
  }

  if (type === "Pending Customer Created") {
    publishCreditControlEvent({
      eventType: "customer.blocked",
      user,
      entity: "customer",
      entityId: activity.clientCode,
      customerId: activity.clientCode,
      summary: note || `Customer pending/blocked · ${activity.clientCode}`,
    });
    return;
  }

  if (type === "Pending Customer Resolved") {
    publishCreditControlEvent({
      eventType: "customer.unblocked",
      user,
      entity: "customer",
      entityId: activity.clientCode,
      customerId: activity.clientCode,
      summary: note || `Customer resolved/unblocked · ${activity.clientCode}`,
    });
  }
}
