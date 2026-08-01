/**
 * Executive Dashboard aggregator (Sprint C4).
 * Orchestrates existing read-only services — no business logic ownership.
 */

import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { loadActivityEntries } from "../../activity/services/activityTimelineStore";
import { loadCreditControlDashboard } from "../../credit-control/services/dashboardService";
import {
  getBrokenPromises,
  getOutstandingPromises,
  listAllPromises,
} from "../../credit-control/services/paymentPromiseService";
import { queryNotifications } from "../../notifications/services/notificationService";
import type {
  DashboardAlertItem,
  DashboardNavLink,
  DashboardSnapshot,
} from "../models/DashboardMetrics";
import { buildDashboardCharts } from "./dashboardChartsBuilder";
import {
  computeDeliveryMetrics,
  type DeliveryDoc,
} from "./deliveryMetrics";
import {
  computePaymentMetrics,
  type PaymentDoc,
} from "./paymentMetrics";
import {
  computeReturnsMetrics,
  type ReturnDoc,
} from "./returnsMetrics";

async function loadCollectionDocs(
  name: string,
  max = 800
): Promise<Array<Record<string, unknown> & { id: string }>> {
  try {
    const snap = await getDocs(
      query(collection(db, name), orderBy("createdAt", "desc"), limit(max))
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Record<string, unknown>),
    }));
  } catch {
    // Fallback without orderBy if index/field missing
    try {
      const snap = await getDocs(query(collection(db, name), limit(max)));
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Record<string, unknown>),
      }));
    } catch {
      return [];
    }
  }
}

export const DASHBOARD_NAV_LINKS: DashboardNavLink[] = [
  { id: "credit", label: "Credit Control", href: "/credit-control" },
  { id: "payments", label: "Payments", href: "/" },
  { id: "deliveries", label: "Deliveries", href: "/deliveries-v3" },
  { id: "returns", label: "Returns", href: "/" },
  { id: "accountant", label: "Accountant", href: "/credit-control/workbench" },
  { id: "notifications", label: "Notifications", href: "/notifications" },
  { id: "activity", label: "Activity Timeline", href: "/activity" },
];

/**
 * Load a full read-only executive dashboard snapshot.
 */
export async function loadExecutiveDashboardSnapshot(): Promise<DashboardSnapshot> {
  const started = performance.now();
  const now = new Date();

  const [cc, promises, payments, deliveries, returns] = await Promise.all([
    loadCreditControlDashboard().catch(() => null),
    listAllPromises().catch(() => []),
    loadCollectionDocs("payments"),
    loadCollectionDocs("deliveries_v3"),
    loadCollectionDocs("returns"),
  ]);

  const onPromiseCustomers = new Set(
    getOutstandingPromises(promises, now)
      .map((p) => p.customerCode.trim())
      .filter(Boolean)
  );
  const broken = getBrokenPromises(promises, now);

  const pay = computePaymentMetrics(payments as PaymentDoc[], now);
  const del = computeDeliveryMetrics(deliveries as DeliveryDoc[], now);
  const ret = computeReturnsMetrics(returns as ReturnDoc[], now);

  const ntf = queryNotifications({ preset: "all" });
  const accountantUnread = queryNotifications({
    preset: "all",
    source: "accountant",
    unreadOnly: true,
  });
  const criticalNtf = ntf.items.filter((n) => n.type === "critical").slice(0, 8);

  const activities = loadActivityEntries();

  const summary = {
    outstandingCredit: cc?.totalOutstandingAmount ?? 0,
    blockedCustomers: cc?.pendingCustomersCount ?? 0,
    customersOnPromise: onPromiseCustomers.size,
    paymentsToday: pay.paymentsToday,
    cashToday: pay.cashToday,
    chequePending: pay.chequePending,
    deliveriesInProgress: del.inProgress,
    deliveriesCompletedToday: del.completedToday,
    returnsPending: ret.pending,
    returnsCompletedToday: ret.completedToday,
    accountantAlerts: accountantUnread.unreadCount,
    unreadNotifications: ntf.unreadCount,
  };

  const charts = buildDashboardCharts({
    activities,
    cashTotal: pay.cashTotal,
    bankTransferTotal: pay.bankTransferTotal,
    outstandingCredit: summary.outstandingCredit,
    days: 14,
    now,
  });

  const alerts: DashboardAlertItem[] = [];

  for (const p of broken.slice(0, 5)) {
    alerts.push({
      id: `promise-${p.id}`,
      kind: "overdue_promise",
      title: "Overdue promise",
      description: `${p.customerName || p.customerCode} · ${p.promiseAmount}`,
      href: "/credit-control/workbench?promise=broken",
      severity: "critical",
    });
  }

  if (summary.blockedCustomers > 0) {
    alerts.push({
      id: "blocked-customers",
      kind: "blocked_customer",
      title: "Blocked / pending customers",
      description: `${summary.blockedCustomers} pending customer record(s)`,
      href: "/credit-control",
      severity: "warning",
    });
  }

  for (const d of del.outstanding.slice(0, 5)) {
    alerts.push({
      id: `del-${d.id}`,
      kind: "outstanding_delivery",
      title: "Outstanding delivery",
      description: `${String(d.invoice || d.id)} · ${String(d.client || d.region || "")}`,
      href: "/deliveries-v3",
      severity: "warning",
    });
  }

  for (const r of ret.failed.slice(0, 5)) {
    alerts.push({
      id: `ret-${r.id}`,
      kind: "failed_return",
      title: "Failed / rejected return",
      description: `${String(r.returnId || r.id)} · ${String(r.clientName || "")}`,
      href: "/",
      severity: "critical",
    });
  }

  for (const p of pay.rejectedCheques.slice(0, 5)) {
    alerts.push({
      id: `chq-${p.id}`,
      kind: "rejected_cheque",
      title: "Rejected cheque",
      description: `${String(p.paymentId || p.id)} · ${String(p.clientName || "")}`,
      href: "/",
      severity: "critical",
    });
  }

  for (const n of criticalNtf.slice(0, 5)) {
    alerts.push({
      id: `ntf-${n.id}`,
      kind: "critical_notification",
      title: n.title,
      description: n.body,
      href: "/notifications",
      severity: "critical",
    });
  }

  return {
    loadedAt: now.toISOString(),
    summary,
    charts,
    alerts,
    tookMs: Math.round(performance.now() - started),
  };
}
