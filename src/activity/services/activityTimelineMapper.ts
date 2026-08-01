/**
 * Maps Platform Events → Activity Timeline entries (Sprint C2).
 * Passive mapping only — no business logic.
 */

import type { PlatformEvent } from "../../platform/models/PlatformEvent";
import type {
  ActivityModule,
  ActivitySeverity,
  ActivityTimelineEntry,
} from "../models/ActivityTimelineTypes";

function payloadStr(
  event: PlatformEvent,
  key: string
): string | null {
  const v = event.payload?.[key];
  return typeof v === "string" && v.trim() ? v : null;
}

function canonicalize(eventType: string): string {
  const t = eventType.trim();
  if (t === "legal.notice") return "legal.notice.sent";
  if (t === "payment.promise.created") return "promise.created";
  if (t === "payment.promise.fulfilled") return "promise.fulfilled";
  return t;
}

const SUPPORTED = new Set<string>([
  "invoice.created",
  "invoice.paid",
  "customer.blocked",
  "customer.unblocked",
  "legal.notice.sent",
  "promise.created",
  "promise.fulfilled",
  "payment.created",
  "payment.updated",
  "payment.cash",
  "payment.bank_transfer",
  "cheque.received",
  "cheque.cleared",
  "cheque.rejected",
  "receipt.generated",
  "delivery.created",
  "delivery.started",
  "delivery.completed",
  "delivery.updated",
  "delivery.deleted",
  "delivery.signature.customer",
  "delivery.pdf.generated",
  "return.created",
  "return.assigned",
  "return.started",
  "return.completed",
  "return.failed",
  "return.updated",
  "return.signature",
  "return.photo.uploaded",
  "return.pdf.generated",
  "accounting.entry.created",
  "accounting.reconciliation.completed",
  "report.generated",
  "export.generated",
  "aging.generated",
]);

type Spec = {
  title: string;
  severity: ActivitySeverity;
};

const SPECS: Record<string, Spec> = {
  "invoice.created": { title: "Invoice created", severity: "information" },
  "invoice.paid": { title: "Invoice paid", severity: "success" },
  "customer.blocked": { title: "Customer blocked", severity: "critical" },
  "customer.unblocked": { title: "Customer unblocked", severity: "success" },
  "legal.notice.sent": { title: "Legal notice sent", severity: "warning" },
  "promise.created": { title: "Payment promise created", severity: "information" },
  "promise.fulfilled": { title: "Payment promise fulfilled", severity: "success" },
  "payment.created": { title: "Payment created", severity: "information" },
  "payment.updated": { title: "Payment updated", severity: "information" },
  "payment.cash": { title: "Cash payment", severity: "success" },
  "payment.bank_transfer": { title: "Bank transfer", severity: "success" },
  "cheque.received": { title: "Cheque received", severity: "information" },
  "cheque.cleared": { title: "Cheque cleared", severity: "success" },
  "cheque.rejected": { title: "Cheque rejected", severity: "critical" },
  "receipt.generated": { title: "Receipt generated", severity: "system" },
  "delivery.created": { title: "Delivery created", severity: "information" },
  "delivery.started": { title: "Delivery started", severity: "information" },
  "delivery.completed": { title: "Delivery completed", severity: "success" },
  "delivery.updated": { title: "Delivery updated", severity: "information" },
  "delivery.deleted": { title: "Delivery deleted", severity: "warning" },
  "delivery.signature.customer": {
    title: "Customer signature captured",
    severity: "success",
  },
  "delivery.pdf.generated": { title: "Delivery PDF generated", severity: "system" },
  "return.created": { title: "Return created", severity: "information" },
  "return.assigned": { title: "Return assigned", severity: "information" },
  "return.started": { title: "Return started", severity: "information" },
  "return.completed": { title: "Return completed", severity: "success" },
  "return.failed": { title: "Return failed", severity: "critical" },
  "return.updated": { title: "Return updated", severity: "information" },
  "return.signature": { title: "Return signature captured", severity: "success" },
  "return.photo.uploaded": { title: "Return photo uploaded", severity: "system" },
  "return.pdf.generated": { title: "Return PDF generated", severity: "system" },
  "accounting.entry.created": {
    title: "Accounting entry created",
    severity: "information",
  },
  "accounting.reconciliation.completed": {
    title: "Reconciliation completed",
    severity: "success",
  },
  "report.generated": { title: "Report generated", severity: "system" },
  "export.generated": { title: "Export generated", severity: "system" },
  "aging.generated": { title: "Aging report generated", severity: "system" },
};

function resolveInvoice(event: PlatformEvent): string | null {
  if (event.entity === "invoice" && event.entityId) return event.entityId;
  return (
    payloadStr(event, "invoiceNumber") ||
    payloadStr(event, "invoiceId") ||
    null
  );
}

function resolveCustomer(event: PlatformEvent): string | null {
  return (
    event.customerName ||
    event.customerId ||
    payloadStr(event, "customerName") ||
    payloadStr(event, "customerId") ||
    null
  );
}

/**
 * Map a platform event to a timeline entry, or null if unsupported.
 */
export function mapPlatformEventToActivity(
  event: PlatformEvent
): ActivityTimelineEntry | null {
  if (!event?.id) return null;

  const canonical = canonicalize(event.eventType);
  if (!SUPPORTED.has(canonical)) return null;

  const spec = SPECS[canonical];
  if (!spec) return null;

  const customer = resolveCustomer(event);
  const invoice = resolveInvoice(event);
  const referenceId =
    event.entityId ||
    invoice ||
    event.customerId ||
    payloadStr(event, "firestoreId") ||
    event.id;

  const descriptionParts = [
    event.summary || null,
    customer ? `Customer: ${customer}` : null,
    invoice ? `Invoice: ${invoice}` : null,
    event.user ? `by ${event.user}` : null,
  ].filter(Boolean);

  return {
    activityId: `act_${event.id}`,
    platformEventId: event.id,
    timestamp: event.timestamp || new Date().toISOString(),
    module: event.module as ActivityModule,
    event: canonical,
    title: spec.title,
    description: descriptionParts.join(" · ") || spec.title,
    customer,
    invoice,
    performedBy: event.user ?? null,
    referenceId,
    severity: spec.severity,
    metadata: {
      platformEventType: event.eventType,
      entity: event.entity ?? null,
      entityId: event.entityId ?? null,
      customerId: event.customerId ?? null,
      customerName: event.customerName ?? null,
      ...(event.payload ?? {}),
    },
  };
}

export function isSupportedActivityEventType(eventType: string): boolean {
  return SUPPORTED.has(canonicalize(eventType));
}
