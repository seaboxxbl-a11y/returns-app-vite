/**
 * Payments → Platform event publisher (Sprint B2).
 * Maps meaningful payment actions to platform events. No business calculations.
 * Reuses the B1 Platform Event Dispatcher — does not create a second event system.
 */

import type { PaymentEventType } from "../models/PlatformEvent";
import { publishPlatformEvent } from "./platformEventDispatcher";

export type PaymentsPublishInput = {
  eventType: PaymentEventType;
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

export function publishPaymentsEvent(input: PaymentsPublishInput): void {
  publishPlatformEvent({
    module: "payments",
    eventType: input.eventType,
    user: input.user,
    entity:
      input.entity ??
      (input.eventType.startsWith("receipt.")
        ? "other"
        : input.eventType.startsWith("cheque.")
          ? "payment"
          : input.eventType.startsWith("promise.")
            ? "other"
            : "payment"),
    entityId: input.entityId,
    customerId: input.customerId ?? null,
    customerName: input.customerName ?? null,
    summary: input.summary,
    payload: input.payload,
    oldValue: input.oldValue,
    newValue: input.newValue,
  });
}

function normalizePaymentType(paymentType: string | null | undefined): string {
  return String(paymentType ?? "")
    .trim()
    .toLowerCase();
}

/**
 * After a payment document is successfully created in Firestore.
 * Emits payment.created plus method-specific events (cash / cheque / bank transfer).
 */
export function publishPaymentCreatedPlatformEvents(args: {
  docId: string;
  paymentId?: string | null;
  clientName?: string | null;
  paymentType?: string | null;
  amount?: number | null;
  chequeNumber?: string | null;
  status?: string | null;
  createdBy?: string | null;
}): void {
  const user = args.createdBy || "user";
  const entityId = args.paymentId || args.docId;
  const customerName = args.clientName ?? null;
  const type = normalizePaymentType(args.paymentType);

  publishPaymentsEvent({
    eventType: "payment.created",
    user,
    entity: "payment",
    entityId,
    customerName,
    summary: `Payment created · ${customerName || entityId}`,
    payload: {
      firestoreId: args.docId,
      paymentType: args.paymentType ?? null,
      amount: args.amount ?? null,
      status: args.status ?? null,
      chequeNumber: args.chequeNumber ?? null,
    },
    newValue: {
      status: args.status ?? null,
      paymentType: args.paymentType ?? null,
      amount: args.amount ?? null,
    },
  });

  if (type === "cash") {
    publishPaymentsEvent({
      eventType: "payment.cash",
      user,
      entity: "payment",
      entityId,
      customerName,
      summary: `Cash payment · ${customerName || entityId}`,
      payload: {
        firestoreId: args.docId,
        amount: args.amount ?? null,
      },
    });
  } else if (type === "cheque") {
    publishPaymentsEvent({
      eventType: "cheque.received",
      user,
      entity: "payment",
      entityId,
      customerName,
      summary: `Cheque received · ${args.chequeNumber || entityId}`,
      payload: {
        firestoreId: args.docId,
        chequeNumber: args.chequeNumber ?? null,
        amount: args.amount ?? null,
      },
    });
  } else if (
    type === "bank transfer" ||
    type === "bank_transfer" ||
    type === "transfer"
  ) {
    publishPaymentsEvent({
      eventType: "payment.bank_transfer",
      user,
      entity: "payment",
      entityId,
      customerName,
      summary: `Bank transfer · ${customerName || entityId}`,
      payload: {
        firestoreId: args.docId,
        amount: args.amount ?? null,
      },
    });
  }
}

/** After accountant approve — also maps Cheque → cheque.cleared. */
export function publishPaymentApprovedPlatformEvents(args: {
  docId: string;
  paymentId?: string | null;
  clientName?: string | null;
  paymentType?: string | null;
  amount?: number | null;
  chequeNumber?: string | null;
  approvedBy?: string | null;
}): void {
  const user = args.approvedBy || "accountant";
  const entityId = args.paymentId || args.docId;
  const customerName = args.clientName ?? null;

  publishPaymentsEvent({
    eventType: "payment.updated",
    user,
    entity: "payment",
    entityId,
    customerName,
    summary: `Payment approved · ${customerName || entityId}`,
    oldValue: { status: null },
    newValue: { status: "Approved" },
    payload: {
      firestoreId: args.docId,
      paymentType: args.paymentType ?? null,
      amount: args.amount ?? null,
    },
  });

  if (normalizePaymentType(args.paymentType) === "cheque") {
    publishPaymentsEvent({
      eventType: "cheque.cleared",
      user,
      entity: "payment",
      entityId,
      customerName,
      summary: `Cheque cleared · ${args.chequeNumber || entityId}`,
      payload: {
        firestoreId: args.docId,
        chequeNumber: args.chequeNumber ?? null,
      },
    });
  }
}

/** After accountant reject — also maps Cheque → cheque.rejected. */
export function publishPaymentRejectedPlatformEvents(args: {
  docId: string;
  paymentId?: string | null;
  clientName?: string | null;
  paymentType?: string | null;
  chequeNumber?: string | null;
  rejectedBy?: string | null;
}): void {
  const user = args.rejectedBy || "accountant";
  const entityId = args.paymentId || args.docId;
  const customerName = args.clientName ?? null;

  publishPaymentsEvent({
    eventType: "payment.updated",
    user,
    entity: "payment",
    entityId,
    customerName,
    summary: `Payment rejected · ${customerName || entityId}`,
    newValue: { status: "Rejected" },
    payload: {
      firestoreId: args.docId,
      paymentType: args.paymentType ?? null,
    },
  });

  if (normalizePaymentType(args.paymentType) === "cheque") {
    publishPaymentsEvent({
      eventType: "cheque.rejected",
      user,
      entity: "payment",
      entityId,
      customerName,
      summary: `Cheque rejected · ${args.chequeNumber || entityId}`,
      payload: {
        firestoreId: args.docId,
        chequeNumber: args.chequeNumber ?? null,
      },
    });
  }
}

/** Generic payment field/status update (assign, collect, etc.). */
export function publishPaymentUpdatedPlatformEvent(args: {
  docId: string;
  paymentId?: string | null;
  clientName?: string | null;
  user?: string | null;
  summary?: string;
  oldStatus?: string | null;
  newStatus?: string | null;
  payload?: Record<string, string | number | boolean | null>;
}): void {
  const entityId = args.paymentId || args.docId;
  publishPaymentsEvent({
    eventType: "payment.updated",
    user: args.user || "user",
    entity: "payment",
    entityId,
    customerName: args.clientName ?? null,
    summary: args.summary || `Payment updated · ${entityId}`,
    oldValue: args.oldStatus != null ? { status: args.oldStatus } : undefined,
    newValue: args.newStatus != null ? { status: args.newStatus } : undefined,
    payload: {
      firestoreId: args.docId,
      ...(args.payload ?? {}),
    },
  });
}

/** After receipt PDF uploaded + Firestore fileUrl written. */
export function publishReceiptGeneratedPlatformEvent(args: {
  docId: string;
  paymentId?: string | null;
  clientName?: string | null;
  user?: string | null;
}): void {
  const entityId = args.paymentId || args.docId;
  publishPaymentsEvent({
    eventType: "receipt.generated",
    user: args.user || "user",
    entity: "other",
    entityId,
    customerName: args.clientName ?? null,
    summary: `Receipt generated · ${entityId}`,
    payload: { firestoreId: args.docId },
  });
}

/** After supplier-ledger allocations commit successfully. */
export function publishCreditAllocationPlatformEvents(
  allocations: Array<{
    invoiceId: string;
    paymentId: string;
    amount: number;
  }>
): void {
  for (const alloc of allocations) {
    publishPaymentsEvent({
      eventType: "payment.credit_allocation",
      user: "user",
      entity: "payment",
      entityId: alloc.paymentId,
      summary: `Credit allocation · payment ${alloc.paymentId} → invoice ${alloc.invoiceId}`,
      payload: {
        invoiceId: alloc.invoiceId,
        paymentId: alloc.paymentId,
        amount: alloc.amount,
      },
      newValue: {
        invoiceId: alloc.invoiceId,
        paymentId: alloc.paymentId,
        amount: alloc.amount,
      },
    });
  }
}
