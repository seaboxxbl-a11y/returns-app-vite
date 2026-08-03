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
  openLabel: string | null;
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
  // Credit Control / Customer Timeline
  "invoice.created",
  "invoice.paid",
  "invoice.overdue",
  "customer.blocked",
  "customer.unblocked",
  "customer.note.created",
  "customer.note.updated",
  "legal.notice.sent",
  "promise.created",
  "promise.updated",
  "promise.broken",
  "promise.fulfilled",
  "reminder.sent",
  "reminder.created",
  "payment.allocated",
  "pickup.created",
  "shipment.released",
  "import.completed",
  "import.failed",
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
  "delivery.assigned",
  "delivery.started",
  "delivery.completed",
  "delivery.failed",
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
  openLabel?: string;
};

function customerTimelineHref(customerId: string | null): string {
  if (!customerId) return "/credit-control";
  return `/credit-control/customers/${encodeURIComponent(customerId)}?tab=timeline`;
}

const SPECS: Record<string, SpecSeed> = {
  "invoice.created": {
    type: "information",
    priority: "normal",
    icon: "invoice",
    title: "Invoice created",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "invoice.paid": {
    type: "success",
    priority: "normal",
    icon: "invoice",
    title: "Payment Received",
    href: "/",
    openLabel: "Open Payments",
  },
  "invoice.overdue": {
    type: "warning",
    priority: "high",
    icon: "invoice",
    title: "Invoice Overdue",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "customer.blocked": {
    type: "critical",
    priority: "urgent",
    icon: "customer",
    title: "Customer Blocked",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "customer.unblocked": {
    type: "success",
    priority: "normal",
    icon: "customer",
    title: "Customer Unblocked",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "customer.note.created": {
    type: "information",
    priority: "normal",
    icon: "note",
    title: "Customer Note Added",
    openLabel: "Open Customer Timeline",
  },
  "customer.note.updated": {
    type: "information",
    priority: "normal",
    icon: "note",
    title: "Customer Note Updated",
    openLabel: "Open Customer Timeline",
  },
  "legal.notice.sent": {
    type: "warning",
    priority: "high",
    icon: "legal",
    title: "Legal notice sent",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "promise.created": {
    type: "information",
    priority: "normal",
    icon: "promise",
    title: "Promise To Pay Created",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "promise.updated": {
    type: "information",
    priority: "normal",
    icon: "promise",
    title: "Promise To Pay Updated",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "promise.broken": {
    type: "critical",
    priority: "high",
    icon: "promise",
    title: "Promise Broken",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "promise.fulfilled": {
    type: "success",
    priority: "normal",
    icon: "promise",
    title: "Payment promise fulfilled",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "reminder.sent": {
    type: "warning",
    priority: "normal",
    icon: "reminder",
    title: "Reminder Created",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "reminder.created": {
    type: "warning",
    priority: "normal",
    icon: "reminder",
    title: "Reminder Created",
    href: "/credit-control",
    openLabel: "Open Credit Control",
  },
  "payment.allocated": {
    type: "success",
    priority: "normal",
    icon: "payment",
    title: "Payment Allocated",
    href: "/",
    openLabel: "Open Payments",
  },
  "pickup.created": {
    type: "information",
    priority: "normal",
    icon: "delivery",
    title: "Pickup Created",
    href: "/",
    openLabel: "Open Pickup / Dedouanement",
  },
  "shipment.released": {
    type: "success",
    priority: "normal",
    icon: "delivery",
    title: "Shipment Released",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "import.completed": {
    type: "success",
    priority: "normal",
    icon: "import",
    title: "Import Completed",
    href: "/credit-control/import-centre",
    openLabel: "Open Import Centre",
  },
  "import.failed": {
    type: "critical",
    priority: "high",
    icon: "import",
    title: "Import Failed",
    href: "/credit-control/import-centre",
    openLabel: "Open Import Centre",
  },
  "payment.created": {
    type: "success",
    priority: "normal",
    icon: "payment",
    title: "Payment Received",
    href: "/",
    openLabel: "Open Payments",
  },
  "payment.updated": {
    type: "information",
    priority: "low",
    icon: "payment",
    title: "Payment updated",
    href: "/",
    openLabel: "Open Payments",
  },
  "payment.cash": {
    type: "success",
    priority: "normal",
    icon: "payment",
    title: "Cash payment",
    href: "/",
    openLabel: "Open Payments",
  },
  "payment.bank_transfer": {
    type: "success",
    priority: "normal",
    icon: "payment",
    title: "Bank transfer",
    href: "/",
    openLabel: "Open Payments",
  },
  "cheque.received": {
    type: "information",
    priority: "normal",
    icon: "cheque",
    title: "Cheque received",
    href: "/",
    openLabel: "Open Payments",
  },
  "cheque.cleared": {
    type: "success",
    priority: "normal",
    icon: "cheque",
    title: "Cheque cleared",
    href: "/",
    openLabel: "Open Payments",
  },
  "cheque.rejected": {
    type: "critical",
    priority: "high",
    icon: "cheque",
    title: "Cheque rejected",
    href: "/",
    openLabel: "Open Payments",
  },
  "receipt.generated": {
    type: "system",
    priority: "low",
    icon: "receipt",
    title: "Receipt generated",
    href: "/",
    openLabel: "Open Payments",
  },
  "delivery.created": {
    type: "information",
    priority: "normal",
    icon: "delivery",
    title: "Delivery created",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "delivery.assigned": {
    type: "information",
    priority: "normal",
    icon: "delivery",
    title: "Delivery Assigned",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "delivery.started": {
    type: "information",
    priority: "normal",
    icon: "delivery",
    title: "Delivery started",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "delivery.completed": {
    type: "success",
    priority: "normal",
    icon: "delivery",
    title: "Delivery Completed",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "delivery.failed": {
    type: "critical",
    priority: "high",
    icon: "delivery",
    title: "Delivery Failed",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "delivery.signature.customer": {
    type: "success",
    priority: "normal",
    icon: "signature",
    title: "Customer signature captured",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "delivery.updated": {
    type: "information",
    priority: "low",
    icon: "delivery",
    title: "Delivery updated",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "delivery.deleted": {
    type: "warning",
    priority: "normal",
    icon: "delivery",
    title: "Delivery deleted",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "delivery.pdf.generated": {
    type: "system",
    priority: "low",
    icon: "pdf",
    title: "Delivery PDF generated",
    href: "/deliveries-v3",
    openLabel: "Open Deliveries",
  },
  "return.created": {
    type: "information",
    priority: "normal",
    icon: "return",
    title: "Return Created",
    href: "/",
    openLabel: "Open Returns",
  },
  "return.assigned": {
    type: "information",
    priority: "normal",
    icon: "return",
    title: "Return assigned",
    href: "/",
    openLabel: "Open Returns",
  },
  "return.started": {
    type: "information",
    priority: "normal",
    icon: "return",
    title: "Return started",
    href: "/",
    openLabel: "Open Returns",
  },
  "return.completed": {
    type: "success",
    priority: "normal",
    icon: "return",
    title: "Return Completed",
    href: "/",
    openLabel: "Open Returns",
  },
  "return.failed": {
    type: "critical",
    priority: "high",
    icon: "return",
    title: "Return failed",
    href: "/",
    openLabel: "Open Returns",
  },
  "return.updated": {
    type: "information",
    priority: "low",
    icon: "return",
    title: "Return updated",
    href: "/",
    openLabel: "Open Returns",
  },
  "return.photo.uploaded": {
    type: "system",
    priority: "low",
    icon: "photo",
    title: "Return photo uploaded",
    href: "/",
    openLabel: "Open Returns",
  },
  "return.signature": {
    type: "success",
    priority: "normal",
    icon: "signature",
    title: "Return signature captured",
    href: "/",
    openLabel: "Open Returns",
  },
  "return.pdf.generated": {
    type: "system",
    priority: "low",
    icon: "pdf",
    title: "Return PDF generated",
    href: "/",
    openLabel: "Open Returns",
  },
  "accounting.entry.created": {
    type: "information",
    priority: "normal",
    icon: "accountant",
    title: "Accounting entry created",
    href: "/credit-control/workbench",
    openLabel: "Open Accountant Workbench",
  },
  "accounting.reconciliation.completed": {
    type: "success",
    priority: "normal",
    icon: "accountant",
    title: "Reconciliation completed",
    href: "/supplier-ledger",
    openLabel: "Open Supplier Ledger",
  },
  "report.generated": {
    type: "system",
    priority: "low",
    icon: "report",
    title: "Report generated",
    href: "/credit-control/reports",
    openLabel: "Open Reports",
  },
  "export.generated": {
    type: "success",
    priority: "normal",
    icon: "export",
    title: "Large Export Finished",
    href: "/credit-control/reports",
    openLabel: "Open Reports",
  },
  "aging.generated": {
    type: "system",
    priority: "low",
    icon: "report",
    title: "Aging report generated",
    href: "/credit-control/reports",
    openLabel: "Open Reports",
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

  const href =
    canonical === "customer.note.created" ||
    canonical === "customer.note.updated"
      ? customerTimelineHref(customerId)
      : seed.href ?? null;

  return {
    canonicalEventType: canonical,
    source: moduleToSource(event.module),
    type: seed.type,
    priority: seed.priority,
    icon: seed.icon,
    href,
    openLabel: seed.openLabel ?? null,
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
