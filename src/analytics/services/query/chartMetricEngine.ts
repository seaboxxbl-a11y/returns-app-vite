/**
 * Chart metric catalog — one reusable list for every analytics chart.
 * Values come from finalizeMetrics (same engine as KPIs).
 */

import type { AnalyticsFormatKind } from "../../utils/formatAnalytics";
import type { AnalyticsMetricId } from "../query/queryTypes";

export type ChartMetricDef = {
  id: AnalyticsMetricId;
  label: string;
  format: AnalyticsFormatKind;
};

/** Metrics selectable on every chart (Phase 2). */
export const CHART_METRICS: ChartMetricDef[] = [
  { id: "netRevenue", label: "Net Revenue", format: "currency" },
  { id: "grossRevenue", label: "Revenue HT", format: "currency" },
  { id: "quantity", label: "Quantity Sold", format: "quantity" },
  { id: "margin", label: "Margin", format: "currency" },
  { id: "marginPercent", label: "Margin %", format: "percent" },
  { id: "invoices", label: "Invoice Count", format: "integer" },
  { id: "tickets", label: "Ticket Count", format: "integer" },
  { id: "clients", label: "Customer Count", format: "integer" },
  { id: "averageTicket", label: "Average Basket", format: "currency" },
  {
    id: "averageSellingPrice",
    label: "Average Selling Price",
    format: "currency",
  },
  { id: "averageMargin", label: "Average Margin", format: "currency" },
  { id: "cost", label: "Cost", format: "currency" },
  { id: "grossProfit", label: "Gross Profit", format: "currency" },
];

export const CHART_METRIC_IDS: AnalyticsMetricId[] = CHART_METRICS.map(
  (m) => m.id
);

export function chartMetricDef(
  id: AnalyticsMetricId
): ChartMetricDef | undefined {
  return CHART_METRICS.find((m) => m.id === id);
}

export type ChartTopN = 10 | 20 | 50 | 100 | "all";

export function applyTopN<T extends { value: number }>(
  rows: T[],
  topN: ChartTopN
): T[] {
  const sorted = [...rows].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  if (topN === "all") return sorted;
  return sorted.slice(0, topN);
}
