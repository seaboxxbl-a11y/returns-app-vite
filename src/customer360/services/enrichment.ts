/**
 * Enrich Customer 360 with Audit Trail + Notifications (Sprint A14).
 * Read-only consumption of existing platform services.
 */

import { getAuditTimeline } from "../../audit/services/auditService";
import { queryNotifications } from "../../notifications/services/notificationService";
import type {
  Customer360Bundle,
  CustomerNotificationRow,
  CustomerTimelineRow,
} from "../models/Customer360Types";

export function enrichWithAuditTimeline(
  bundle: Customer360Bundle
): CustomerTimelineRow[] {
  try {
    const timeline = getAuditTimeline({
      kind: "customer",
      subjectId: bundle.customerId,
      subjectLabel: bundle.profile.customerName,
      filters: { preset: "all" },
    });
    if (timeline.items.length) {
      return timeline.items.map((item) => ({
        id: item.event.id,
        timestamp: item.event.timestamp,
        module: item.event.module,
        action: item.event.action,
        summary: item.title,
        user: item.event.user,
      }));
    }
  } catch {
    /* audit may be empty before seed */
  }

  // Fallback chronological rows from prepared history if audit has no hits
  return [
    ...bundle.payments.map((p) => ({
      id: `pay-${p.paymentId}`,
      timestamp: `${p.paymentDate}T10:00:00.000Z`,
      module: "payments",
      action: "create",
      summary: `Payment ${p.paymentId} · ${p.method}`,
      user: p.collector,
    })),
    ...bundle.deliveries.map((d) => ({
      id: `del-${d.deliveryNumber}`,
      timestamp: `${d.date}T12:00:00.000Z`,
      module: "deliveries",
      action: "update",
      summary: `Delivery ${d.deliveryNumber} · ${d.status}`,
      user: d.driver,
    })),
    ...bundle.invoices.map((inv) => ({
      id: `inv-${inv.invoiceNumber}`,
      timestamp: `${inv.invoiceDate}T09:00:00.000Z`,
      module: "creditControl",
      action: "create",
      summary: `Invoice ${inv.invoiceNumber} · ${inv.status}`,
      user: bundle.profile.salesRepresentative,
    })),
  ].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function enrichWithNotifications(
  bundle: Customer360Bundle
): CustomerNotificationRow[] {
  try {
    const { items } = queryNotifications({ preset: "all" });
    const related = items.filter((n) => {
      const hay = `${n.title} ${n.body} ${n.entityId ?? ""} ${JSON.stringify(n.metadata ?? {})}`;
      return (
        hay.includes(bundle.customerId) ||
        hay.toLowerCase().includes(bundle.profile.customerName.toLowerCase()) ||
        bundle.invoices.some((i) => hay.includes(i.invoiceNumber)) ||
        bundle.payments.some((p) => hay.includes(p.paymentId))
      );
    });

    if (related.length) {
      return related.slice(0, 20).map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        status: n.status,
        createdAt: n.createdAt,
        critical: n.type === "critical",
      }));
    }
  } catch {
    /* ignore */
  }

  // Prepared notification highlights for the 360 view
  const prepared: CustomerNotificationRow[] = [];
  if (bundle.financial.overdue > 0) {
    prepared.push({
      id: `prep-overdue-${bundle.customerId}`,
      type: "critical",
      title: "Overdue balance",
      body: `Overdue amount requires attention for ${bundle.profile.customerName}.`,
      status: "unread",
      createdAt: new Date().toISOString(),
      critical: true,
    });
  }
  const pendingDel = bundle.deliveries.filter((d) =>
    /pending|open/i.test(d.status)
  );
  if (pendingDel.length) {
    prepared.push({
      id: `prep-del-${bundle.customerId}`,
      type: "warning",
      title: "Pending deliveries",
      body: `${pendingDel.length} delivery(ies) still pending.`,
      status: "unread",
      createdAt: new Date().toISOString(),
      critical: false,
    });
  }
  if (bundle.profile.accountStatus === "overLimit") {
    prepared.push({
      id: `prep-credit-${bundle.customerId}`,
      type: "critical",
      title: "Credit alert",
      body: "Account status indicates credit watch.",
      status: "unread",
      createdAt: new Date().toISOString(),
      critical: true,
    });
  }
  return prepared;
}
