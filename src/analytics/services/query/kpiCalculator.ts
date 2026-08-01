/**
 * KPI calculator (Sprint A5).
 */

import type {
  AnalyticsKPI,
  AnalyticsMetricId,
} from "./queryTypes";
import { growthPercent } from "./queryHelpers";

const LABELS: Record<AnalyticsMetricId, string> = {
  revenue: "Revenue",
  grossRevenue: "Gross Revenue",
  creditNotes: "Credit Notes",
  netRevenue: "Net Revenue",
  margin: "Margin",
  marginPercent: "Margin %",
  quantity: "Quantity",
  cases: "Cases",
  bottles: "Bottles",
  tickets: "Tickets",
  averageTicket: "Average Ticket",
  clients: "Clients",
  invoices: "Invoices",
  outstanding: "Outstanding",
  payments: "Payments",
  stock: "Stock",
  inventoryValue: "Inventory Value",
};

const FORMATS: Record<AnalyticsMetricId, AnalyticsKPI["format"]> = {
  revenue: "currency",
  grossRevenue: "currency",
  creditNotes: "currency",
  netRevenue: "currency",
  margin: "currency",
  marginPercent: "percent",
  quantity: "number",
  cases: "number",
  bottles: "number",
  tickets: "integer",
  averageTicket: "currency",
  clients: "integer",
  invoices: "integer",
  outstanding: "currency",
  payments: "currency",
  stock: "number",
  inventoryValue: "currency",
};

export function buildKpis(
  metrics: AnalyticsMetricId[],
  totals: Record<string, number>,
  previousTotals?: Record<string, number>
): AnalyticsKPI[] {
  return metrics.map((id) => {
    const value = totals[id] ?? 0;
    const previousValue =
      previousTotals && previousTotals[id] != null
        ? previousTotals[id]
        : null;
    return {
      id,
      label: LABELS[id] ?? id,
      value,
      previousValue,
      growthPercent:
        previousValue == null
          ? null
          : growthPercent(value, previousValue),
      format: FORMATS[id] ?? "number",
      isNegativeImpact: id === "creditNotes",
    };
  });
}
