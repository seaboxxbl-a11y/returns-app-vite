/**
 * Maps Platform Events → notification specs (Sprint C1).
 * Passive mapping only — no business logic.
 */

import type { PlatformEvent, PlatformModuleId } from "../../platform/models/PlatformEvent";
import type {
  NotificationPriority,
  NotificationSource,
  NotificationType,
} from "../models/NotificationTypes";

export type MappedNotificationSpec = {
  canonicalEventType: string;
  source: NotificationSource;
  type: NotificationType;
  priority: NotificationPriority;
  icon: string;
  href: string | null;
  entity: string | null;
  entityId: string | null;
  customerId: string | null;
  customerName: string | null;
  invoiceId: string | null;
  defaultTitle: string;
  defaultBody: string;
};

function moduleToSource(module: PlatformModuleId): NotificationSource {
  if (module === "creditControl") return "creditControl";
  if (module === "payments") return "payments";
  if (module === "deliveries") return "deliveries";
  if (module === "returns") return "returns";
  if (module === "accountant") return "accountant";
  if (module === "analytics") return "analytics";
  return "platform";
}

function payloadStr(
  event: PlatformEvent,
  key: string
): string | null {
  const v = event.payload?.[key];
  return typeof v === "string" && v.trim() ? v : null;
}

function resolveInvoiceId(event: PlatformEvent): string | null {
  if (event.entity === "invoice" && event.entityId) return event.entityId;
  return (
    payloadStr(event, "invoiceNumber") ||
    payloadStr(event, "invoiceId") ||
    null
  );
}

function resolveCustomerId(event: PlatformEvent): string | null {
  return event.customerId ?? payloadStr(event, "customerId") ?? null;
}

/** Normalize aliases from the C1 product list → Phase B event types. */
export function canonicalizePlatformEventType(eventType: string): string {
  const t = eventType.trim();
  if (t === "legal.notice") return "legal.notice.sent";
  if (t === "payment.promise.created") return "promise.created";
  if (t === "payment.promise.fulfilled") return "promise.fulfilled";
  return t;
}

const SUPPORTED = new Set<string>([
  // Credit Control
  "invoice.created",
  "invoice.paid",
  "customer.blocked",
  "customer.unblocked",
  "legal.notice.sent",
  "promise.created",
  "promise.fulfilled",
  // Payments
  "payment.created",
  "payment.updated",
  "payment.cash",
  "payment.bank_transfer",
  "cheque.received",
  "cheque.cleared",
  "cheque.rejected",
  "receipt.generated",
  // Deliveries
  "delivery.created",
  "delivery.started",
  "delivery.completed",
  "delivery.signature.customer",
  "delivery.updated",
  "delivery.deleted",
  "delivery.pdf.generated",
  // Returns
  "return.created",
  "return.assigned",
  "return.started",
  "return.completed",
  "return.failed",
  "return.updated",
  "return.photo.uploaded",
  "return.signature",
  "return.pdf.generated",
  // Accountant
  "accounting.entry.created",
  "accounting.reconciliation.completed",
  "report.generated",
  "export.generated",
  "aging.generated",
]);

type SpecSeed = {
  type: NotificationType;
  priority: NotificationPriority;
  icon: string;
  title: string;
  href?: string | null;
};

const SPECS: Record<string, SpecSeed> = {
  "invoice.created": {
    type: "information",
    priority: "normal",
    icon: "invoice",
    title: "Invoice created",
    href: "/credit-control",
  },
  "invoice.paid": {
    type: "success",
    priority: "normal",
    icon: "invoice",
    title: "Invoice paid",
    href: "/credit-control",
  },
  "customer.blocked": {
    type: "critical",
    priority: "urgent",
    icon: "customer",
    title: "Customer blocked",
    href: "/credit-control",
  },
  "customer.unblocked": {
    type: "success",
    priority: "normal",
    icon: "customer",
    title: "Customer unblocked",
    href: "/credit-control",
  },
  "legal.notice.sent": {
    type: "warning",
    priority: "high",
    icon: "legal",
    title: "Legal notice sent",
    href: "/credit-control",
  },
  "promise.created": {
    type: "information",
    priority: "normal",
    icon: "promise",
    title: "Payment promise created",
    href: "/credit-control",
  },
  "promise.fulfilled": {
    type: "success",
    priority: "normal",
    icon: "promise",
    title: "Payment promise fulfilled",
    href: "/credit-control",
  },
  "payment.created": {
    type: "information",
    priority: "normal",
    icon: "payment",
    title: "Payment created",
    href: "/",
  },
  "payment.updated": {
    type: "information",
    priority: "low",
    icon: "payment",
    title: "Payment updated",
    href: "/",
  },
  "payment.cash": {
    type: "success",
    priority: "normal",
    icon: "payment",
    title: "Cash payment",
    href: "/",
  },
  "payment.bank_transfer": {
    type: "success",
    priority: "normal",
    icon: "payment",
    title: "Bank transfer",
    href: "/",
  },
  "cheque.received": {
    type: "information",
    priority: "normal",
    icon: "cheque",
    title: "Cheque received",
    href: "/",
  },
  "cheque.cleared": {
    type: "success",
    priority: "normal",
    icon: "cheque",
    title: "Cheque cleared",
    href: "/",
  },
  "cheque.rejected": {
    type: "critical",
    priority: "high",
    icon: "cheque",
    title: "Cheque rejected",
    href: "/",
  },
  "receipt.generated": {
    type: "system",
    priority: "low",
    icon: "receipt",
    title: "Receipt generated",
    href: "/",
  },
  "delivery.created": {
    type: "information",
    priority: "normal",
    icon: "delivery",
    title: "Delivery created",
    href: "/deliveries-v3",
  },
  "delivery.started": {
    type: "information",
    priority: "normal",
    icon: "delivery",
    title: "Delivery started",
    href: "/deliveries-v3",
  },
  "delivery.completed": {
    type: "success",
    priority: "normal",
    icon: "delivery",
    title: "Delivery completed",
    href: "/deliveries-v3",
  },
  "delivery.signature.customer": {
    type: "success",
    priority: "normal",
    icon: "signature",
    title: "Customer signature captured",
    href: "/deliveries-v3",
  },
  "delivery.updated": {
    type: "information",
    priority: "low",
    icon: "delivery",
    title: "Delivery updated",
    href: "/deliveries-v3",
  },
  "delivery.deleted": {
    type: "warning",
    priority: "normal",
    icon: "delivery",
    title: "Delivery deleted",
    href: "/deliveries-v3",
  },
  "delivery.pdf.generated": {
    type: "system",
    priority: "low",
    icon: "pdf",
    title: "Delivery PDF generated",
    href: "/deliveries-v3",
  },
  "return.created": {
    type: "information",
    priority: "normal",
    icon: "return",
    title: "Return created",
    href: "/",
  },
  "return.assigned": {
    type: "information",
    priority: "normal",
    icon: "return",
    title: "Return assigned",
    href: "/",
  },
  "return.started": {
    type: "information",
    priority: "normal",
    icon: "return",
    title: "Return started",
    href: "/",
  },
  "return.completed": {
    type: "success",
    priority: "normal",
    icon: "return",
    title: "Return completed",
    href: "/",
  },
  "return.failed": {
    type: "critical",
    priority: "high",
    icon: "return",
    title: "Return failed",
    href: "/",
  },
  "return.updated": {
    type: "information",
    priority: "low",
    icon: "return",
    title: "Return updated",
    href: "/",
  },
  "return.photo.uploaded": {
    type: "system",
    priority: "low",
    icon: "photo",
    title: "Return photo uploaded",
    href: "/",
  },
  "return.signature": {
    type: "success",
    priority: "normal",
    icon: "signature",
    title: "Return signature captured",
    href: "/",
  },
  "return.pdf.generated": {
    type: "system",
    priority: "low",
    icon: "pdf",
    title: "Return PDF generated",
    href: "/",
  },
  "accounting.entry.created": {
    type: "information",
    priority: "normal",
    icon: "accountant",
    title: "Accounting entry created",
    href: "/credit-control/workbench",
  },
  "accounting.reconciliation.completed": {
    type: "success",
    priority: "normal",
    icon: "accountant",
    title: "Reconciliation completed",
    href: "/supplier-ledger",
  },
  "report.generated": {
    type: "system",
    priority: "low",
    icon: "report",
    title: "Report generated",
    href: "/credit-control/reports",
  },
  "export.generated": {
    type: "system",
    priority: "low",
    icon: "export",
    title: "Export generated",
    href: "/credit-control/reports",
  },
  "aging.generated": {
    type: "system",
    priority: "low",
    icon: "report",
    title: "Aging report generated",
    href: "/credit-control/reports",
  },
};

/**
 * Map a platform event to a notification spec, or null if unsupported.
 */
export function mapPlatformEventToNotification(
  event: PlatformEvent
): MappedNotificationSpec | null {
  const canonical = canonicalizePlatformEventType(event.eventType);
  if (!SUPPORTED.has(canonical)) return null;

  const seed = SPECS[canonical];
  if (!seed) return null;

  const customerId = resolveCustomerId(event);
  const customerName = event.customerName ?? null;
  const invoiceId = resolveInvoiceId(event);
  const entityId = event.entityId ?? invoiceId ?? customerId ?? event.id;
  const body =
    event.summary ||
    [customerName, invoiceId, entityId].filter(Boolean).join(" · ") ||
    canonical;

  return {
    canonicalEventType: canonical,
    source: moduleToSource(event.module),
    type: seed.type,
    priority: seed.priority,
    icon: seed.icon,
    href: seed.href ?? null,
    entity: event.entity ?? (invoiceId ? "invoice" : customerId ? "customer" : null),
    entityId,
    customerId,
    customerName,
    invoiceId,
    defaultTitle: seed.title,
    defaultBody: body,
  };
}

export function isSupportedPlatformEventType(eventType: string): boolean {
  return SUPPORTED.has(canonicalizePlatformEventType(eventType));
}
