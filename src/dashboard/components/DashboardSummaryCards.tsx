/**
 * Summary cards for Executive Dashboard (Sprint C4).
 */

import type { DashboardSummaryMetrics } from "../models/DashboardMetrics";

type Props = {
  summary: DashboardSummaryMetrics;
};

function money(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

const CARDS: Array<{
  key: keyof DashboardSummaryMetrics;
  label: string;
  format?: "money" | "int";
}> = [
  { key: "outstandingCredit", label: "Outstanding Credit", format: "money" },
  { key: "blockedCustomers", label: "Blocked Customers" },
  { key: "customersOnPromise", label: "Customers on Promise" },
  { key: "paymentsToday", label: "Payments Today" },
  { key: "cashToday", label: "Cash Today", format: "money" },
  { key: "chequePending", label: "Cheque Pending" },
  { key: "deliveriesInProgress", label: "Deliveries In Progress" },
  { key: "deliveriesCompletedToday", label: "Deliveries Completed Today" },
  { key: "returnsPending", label: "Returns Pending" },
  { key: "returnsCompletedToday", label: "Returns Completed Today" },
  { key: "accountantAlerts", label: "Accountant Alerts" },
  { key: "unreadNotifications", label: "Unread Notifications" },
];

export default function DashboardSummaryCards({ summary }: Props) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {CARDS.map((c) => {
        const raw = summary[c.key];
        const value =
          c.format === "money" ? money(Number(raw) || 0) : String(raw ?? 0);
        return (
          <div
            key={c.key}
            className="rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3"
          >
            <p className="text-[11px] uppercase tracking-wide text-slate-500">
              {c.label}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-50">
              {value}
            </p>
          </div>
        );
      })}
    </div>
  );
}
