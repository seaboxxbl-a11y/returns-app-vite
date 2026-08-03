/**
 * Platform event dispatcher (Sprint B1).
 * Fans out to Audit, Notifications, Search, Analytics cache, Customer360.
 * Never throws to callers — integration is best-effort.
 */

import { recordAuditEvent } from "../../audit/services/auditService";
import type { AuditAction, AuditEntityKind, AuditModule } from "../../audit/models/AuditTypes";
import { clearQueryCache } from "../../analytics/services/query/cacheManager";
import { registerSearchDocuments } from "../../search/services/catalog";
import type { SearchResult } from "../../search/models/SearchTypes";
import type { PlatformEvent, PlatformEventHandler } from "../models/PlatformEvent";
import { invalidateCustomer360 } from "./customer360Invalidate";
import { resolveUserDisplayName } from "./userDisplayName";

function uid(): string {
  return `pe_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const extraHandlers = new Set<PlatformEventHandler>();

export function registerPlatformEventHandler(handler: PlatformEventHandler): () => void {
  extraHandlers.add(handler);
  return () => extraHandlers.delete(handler);
}

function mapAuditAction(eventType: string): AuditAction {
  if (
    eventType.includes("created") ||
    eventType.endsWith(".sent") ||
    eventType === "receipt.generated" ||
    eventType === "delivery.pdf.generated" ||
    eventType === "return.pdf.generated" ||
    eventType === "return.photo.uploaded" ||
    eventType.endsWith(".generated") ||
    eventType.endsWith(".exported")
  ) {
    return "create";
  }
  if (eventType.includes("deleted") || eventType === "receipt.cancelled") return "delete";
  if (
    eventType.includes("edited") ||
    eventType.includes("partial") ||
    eventType.includes("updated") ||
    eventType.includes("allocation") ||
    eventType.includes("signature") ||
    eventType.includes("assigned") ||
    eventType.includes("unassigned") ||
    eventType.includes("started") ||
    eventType.includes("changed") ||
    eventType.includes("reconciliation")
  ) {
    return "update";
  }
  if (
    eventType.includes("paid") ||
    eventType.includes("fulfilled") ||
    eventType.includes("cleared") ||
    eventType.includes("completed") ||
    eventType === "payment.full" ||
    eventType === "payment.cash" ||
    eventType === "payment.bank_transfer"
  ) {
    return "approve";
  }
  if (eventType.includes("rejected") || eventType.includes("failed") || eventType.includes("cancelled")) {
    return "reject";
  }
  if (eventType.includes("blocked")) return "other";
  if (eventType.includes("unblocked")) return "other";
  if (eventType.includes("overdue") || eventType.includes("credit_note")) return "update";
  if (eventType.includes("sync")) return "import";
  if (eventType.startsWith("driver.")) return "assign";
  return "other";
}

function mapAuditEntity(event: PlatformEvent): AuditEntityKind {
  if (event.entity === "invoice" || event.eventType.startsWith("invoice.")) {
    if (event.eventType.includes("credit_note")) return "creditNote";
    return "invoice";
  }
  if (event.entity === "customer" || event.eventType.startsWith("customer.")) {
    return "customer";
  }
  if (
    event.entity === "payment" ||
    event.eventType.startsWith("payment.") ||
    event.eventType.startsWith("cheque.")
  ) {
    return "payment";
  }
  if (
    event.entity === "delivery" ||
    event.eventType.startsWith("delivery.")
  ) {
    return "delivery";
  }
  if (event.eventType.startsWith("driver.")) {
    return "driver";
  }
  if (
    event.entity === "return" ||
    event.eventType.startsWith("return.")
  ) {
    return "return";
  }
  if (event.eventType.startsWith("receipt.")) return "other";
  if (event.eventType.startsWith("reminder") || event.eventType.startsWith("legal")) {
    return "other";
  }
  if (event.eventType.startsWith("promise")) return "other";
  return "other";
}

function toSearchDoc(event: PlatformEvent): SearchResult | null {
  const id = event.entityId || event.id;
  if (!id) return null;

  if (event.eventType.startsWith("invoice.")) {
    return {
      id: `cc-inv-${id}`,
      kind: event.eventType.includes("credit_note") ? "creditNote" : "invoice",
      group: "invoices",
      title: id,
      subtitle: event.summary || event.customerName || "Credit Control invoice",
      keywords: [
        id,
        event.customerId ?? "",
        event.customerName ?? "",
        "credit",
        "control",
        event.eventType,
      ].filter(Boolean),
      href: "/credit-control",
      meta: { customerId: event.customerId ?? null },
    };
  }

  if (
    event.eventType.startsWith("payment.") ||
    event.eventType.startsWith("cheque.") ||
    event.eventType.startsWith("receipt.")
  ) {
    return {
      id: `pay-${id}`,
      kind: "payment",
      group: "payments",
      title: id,
      subtitle: event.summary || event.customerName || "Payment",
      keywords: [
        id,
        event.customerName ?? "",
        event.customerId ?? "",
        "payment",
        event.eventType,
      ].filter(Boolean),
      href: "/",
      meta: {
        customerId: event.customerId ?? null,
        firestoreId:
          typeof event.payload?.firestoreId === "string"
            ? event.payload.firestoreId
            : null,
      },
    };
  }

  if (
    event.eventType.startsWith("delivery.") ||
    event.eventType.startsWith("driver.")
  ) {
    return {
      id: `del-${id}`,
      kind: event.eventType.startsWith("driver.") ? "driver" : "delivery",
      group: event.eventType.startsWith("driver.") ? "drivers" : "deliveries",
      title: id,
      subtitle: event.summary || event.customerName || "Delivery",
      keywords: [
        id,
        event.customerName ?? "",
        event.customerId ?? "",
        "delivery",
        event.eventType,
      ].filter(Boolean),
      href: "/deliveries-v3",
      meta: {
        customerId: event.customerId ?? null,
        firestoreId:
          typeof event.payload?.firestoreId === "string"
            ? event.payload.firestoreId
            : null,
      },
    };
  }

  if (event.eventType.startsWith("return.")) {
    return {
      id: `ret-${id}`,
      kind: "return",
      group: "returns",
      title: id,
      subtitle: event.summary || event.customerName || "Return",
      keywords: [
        id,
        event.customerName ?? "",
        event.customerId ?? "",
        "return",
        event.eventType,
      ].filter(Boolean),
      href: "/",
      meta: {
        customerId: event.customerId ?? null,
        firestoreId:
          typeof event.payload?.firestoreId === "string"
            ? event.payload.firestoreId
            : null,
      },
    };
  }

  if (
    event.eventType.startsWith("accounting.") ||
    event.eventType.startsWith("statement.") ||
    event.eventType.startsWith("journal.") ||
    event.eventType.startsWith("trialbalance.") ||
    event.eventType.startsWith("ledger.") ||
    event.eventType.startsWith("aging.") ||
    event.eventType === "report.generated" ||
    event.eventType === "export.generated"
  ) {
    return {
      id: `acc-${id}`,
      kind: "report",
      group: "reports",
      title: id,
      subtitle: event.summary || "Accountant",
      keywords: [
        id,
        event.customerName ?? "",
        "accountant",
        "report",
        event.eventType,
      ].filter(Boolean),
      href: "/credit-control/reports",
      meta: {
        customerId: event.customerId ?? null,
      },
    };
  }

  if (event.eventType.startsWith("customer.") && event.customerId) {
    return {
      id: `cc-cust-${event.customerId}`,
      kind: "customer",
      group: "customers",
      title: event.customerName || event.customerId,
      subtitle: `Customer · ${event.customerId}`,
      keywords: [event.customerId, event.customerName ?? "", "credit", "control"],
      href: `/customer-360/${event.customerId}`,
    };
  }

  return null;
}

/**
 * Dispatch a platform event to all platform services.
 */
export async function dispatchPlatformEvent(
  partial: Omit<PlatformEvent, "id" | "timestamp"> & {
    id?: string;
    timestamp?: string;
  }
): Promise<PlatformEvent> {
  const event: PlatformEvent = {
    ...partial,
    id: partial.id ?? uid(),
    timestamp: partial.timestamp ?? new Date().toISOString(),
  };

  try {
    const actionLabel = (() => {
      const t = event.eventType;
      if (t === "customer.note.created") return "Customer Note Created";
      if (t === "customer.note.updated") return "Customer Note Updated";
      if (t === "promise.created") return "Promise To Pay Created";
      if (t === "promise.updated") return "Promise To Pay Updated";
      if (t === "promise.broken") return "Promise Broken";
      if (t === "invoice.overdue") return "Invoice Overdue";
      if (t === "invoice.paid" || t === "payment.created") return "Payment Received";
      if (t === "customer.blocked") return "Customer Blocked";
      if (t === "customer.unblocked") return "Customer Unblocked";
      if (t === "delivery.assigned") return "Delivery Assigned";
      if (t === "delivery.completed") return "Delivery Completed";
      if (t === "delivery.failed") return "Delivery Failed";
      if (t === "return.created") return "Return Created";
      if (t === "return.completed") return "Return Completed";
      if (t === "reminder.created" || t === "reminder.sent") return "Reminder Created";
      if (t === "export.generated") return "Large Export Finished";
      if (t === "import.completed" || t === "sync.completed") return "Import Completed";
      if (t === "import.failed") return "Import Failed";
      if (t === "pickup.created") return "Pickup Created";
      if (t === "shipment.released") return "Shipment Released";
      if (t === "payment.allocated" || t === "payment.credit_allocation")
        return "Payment Allocated";
      return null;
    })();

    void resolveUserDisplayName(event.user || "system").then((userName) => {
      recordAuditEvent({
        user: userName,
        action: mapAuditAction(event.eventType),
        module: (event.module === "creditControl"
          ? "creditControl"
          : event.module === "payments"
            ? "payments"
            : event.module === "deliveries"
              ? "deliveries"
              : event.module === "returns"
                ? "returns"
                : event.module === "accountant"
                  ? "accountant"
                  : event.module === "analytics"
                    ? "analytics"
                    : "platform") as AuditModule,
        entity: mapAuditEntity(event),
        entityId: event.entityId || event.customerId || event.id,
        entityLabel: event.customerName || event.entityId || event.eventType,
        oldValue: event.oldValue,
        newValue: event.newValue,
        summary:
          actionLabel ||
          event.summary ||
          `${event.module}:${event.eventType}`,
        metadata: {
          eventType: event.eventType,
          customerId: event.customerId ?? null,
          actionLabel,
          invoice:
            typeof event.payload?.invoiceNumber === "string"
              ? event.payload.invoiceNumber
              : null,
          ...(event.payload ?? {}),
        },
        timestamp: event.timestamp,
      });
    });
  } catch {
    /* best-effort */
  }

  // Notifications: Sprint C1 subscriber listens via registerPlatformEventHandler.
  // Do not ingest here — avoids duplicate notifications.

  try {
    const doc = toSearchDoc(event);
    if (doc) registerSearchDocuments([doc]);
  } catch {
    /* best-effort */
  }

  try {
    clearQueryCache();
  } catch {
    /* best-effort */
  }

  try {
    invalidateCustomer360(event.customerId);
  } catch {
    /* best-effort */
  }

  const handlers = Array.from(extraHandlers);
  for (const handler of handlers) {
    try {
      await handler(event);
    } catch {
      /* isolate */
    }
  }

  return event;
}

export function publishPlatformEvent(
  partial: Omit<PlatformEvent, "id" | "timestamp"> & {
    id?: string;
    timestamp?: string;
  }
): void {
  void dispatchPlatformEvent(partial);
}
