/**
 * Executive Dashboard metrics models (Sprint C4).
 * Read-only aggregates — no business logic ownership.
 */

export type DashboardSummaryMetrics = {
  outstandingCredit: number;
  blockedCustomers: number;
  customersOnPromise: number;
  paymentsToday: number;
  cashToday: number;
  chequePending: number;
  deliveriesInProgress: number;
  deliveriesCompletedToday: number;
  returnsPending: number;
  returnsCompletedToday: number;
  accountantAlerts: number;
  unreadNotifications: number;
};

export type DashboardTrendPoint = {
  date: string;
  label: string;
  value: number;
};

export type DashboardChartSeries = {
  outstandingCreditTrend: DashboardTrendPoint[];
  paymentsTrend: DashboardTrendPoint[];
  deliveriesTrend: DashboardTrendPoint[];
  returnsTrend: DashboardTrendPoint[];
  cashVsBankTransfer: Array<{ name: string; value: number }>;
  customerBlockingTrend: DashboardTrendPoint[];
};

export type DashboardAlertItem = {
  id: string;
  kind:
    | "overdue_promise"
    | "blocked_customer"
    | "outstanding_delivery"
    | "failed_return"
    | "rejected_cheque"
    | "critical_notification";
  title: string;
  description: string;
  href?: string | null;
  severity: "warning" | "critical" | "information";
};

export type DashboardNavLink = {
  id: string;
  label: string;
  href: string;
};

export type DashboardSnapshot = {
  loadedAt: string;
  summary: DashboardSummaryMetrics;
  charts: DashboardChartSeries;
  alerts: DashboardAlertItem[];
  tookMs: number;
};
