/**
 * Build chart series from activity timeline + snapshot metrics (Sprint C4).
 * Uses existing activity entries — no duplicated business calculations.
 */

import type { ActivityTimelineEntry } from "../../activity/models/ActivityTimelineTypes";
import type { DashboardChartSeries, DashboardTrendPoint } from "../models/DashboardMetrics";
import {
  lastNDateKeys,
  localDateKey,
  shortLabel,
} from "./dashboardDateUtils";

function emptySeries(keys: string[]): DashboardTrendPoint[] {
  return keys.map((date) => ({
    date,
    label: shortLabel(date),
    value: 0,
  }));
}

function bump(
  series: DashboardTrendPoint[],
  dateKey: string,
  amount = 1
): void {
  const row = series.find((s) => s.date === dateKey);
  if (row) row.value += amount;
}

/**
 * Trend charts are activity-event counts by day (read-only platform signal).
 * Cash vs bank uses payment snapshot totals passed in.
 */
export function buildDashboardCharts(args: {
  activities: ActivityTimelineEntry[];
  cashTotal: number;
  bankTransferTotal: number;
  outstandingCredit: number;
  days?: number;
  now?: Date;
}): DashboardChartSeries {
  const now = args.now ?? new Date();
  const keys = lastNDateKeys(args.days ?? 14, now);

  const outstandingCreditTrend = emptySeries(keys);
  const paymentsTrend = emptySeries(keys);
  const deliveriesTrend = emptySeries(keys);
  const returnsTrend = emptySeries(keys);
  const customerBlockingTrend = emptySeries(keys);

  // Seed last point with live outstanding for a meaningful credit sparkline anchor
  if (outstandingCreditTrend.length > 0) {
    outstandingCreditTrend[outstandingCreditTrend.length - 1].value =
      args.outstandingCredit;
  }

  for (const a of args.activities) {
    const key = localDateKey(new Date(a.timestamp));
    if (!keys.includes(key)) continue;

    if (a.event.startsWith("invoice.") || a.event.startsWith("promise.")) {
      bump(outstandingCreditTrend, key);
    }
    if (
      a.event.startsWith("payment.") ||
      a.event.startsWith("cheque.") ||
      a.event === "receipt.generated"
    ) {
      bump(paymentsTrend, key);
    }
    if (a.event.startsWith("delivery.")) {
      bump(deliveriesTrend, key);
    }
    if (a.event.startsWith("return.")) {
      bump(returnsTrend, key);
    }
    if (
      a.event === "customer.blocked" ||
      a.event === "customer.unblocked"
    ) {
      bump(customerBlockingTrend, key);
    }
  }

  return {
    outstandingCreditTrend,
    paymentsTrend,
    deliveriesTrend,
    returnsTrend,
    cashVsBankTransfer: [
      { name: "Cash", value: Math.max(0, args.cashTotal) },
      { name: "Bank Transfer", value: Math.max(0, args.bankTransferTotal) },
    ],
    customerBlockingTrend,
  };
}
