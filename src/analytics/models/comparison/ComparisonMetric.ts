/**
 * Comparison Studio metric catalog (Sprint A7).
 * Maps to Universal Query Engine metric ids — no calculations here.
 */

import type { AnalyticsMetricId } from "../../services/query/queryTypes";

export type ComparisonMetricId =
  | "revenue"
  | "margin"
  | "marginPercent"
  | "quantity"
  | "cases"
  | "bottles"
  | "invoices"
  | "creditNotes"
  | "averageInvoice"
  | "averageMargin"
  | "averageSellingPrice"
  | "customers"
  | "products"
  | "suppliers"
  | "salespersons"
  | "stock"
  | "growthPercent"
  | "contributionPercent"
  | "runningTotal";

export type ComparisonMetric = {
  id: ComparisonMetricId;
  label: string;
  /** Engine metric used when building the AnalyticsQuery. */
  engineMetric: AnalyticsMetricId;
  format: "number" | "currency" | "percent" | "integer";
  /** When true, value comes from result.growthPercent after comparison run. */
  fromGrowth?: boolean;
};

export const COMPARISON_METRICS: ComparisonMetric[] = [
  { id: "revenue", label: "Revenue", engineMetric: "netRevenue", format: "currency" },
  { id: "margin", label: "Margin", engineMetric: "margin", format: "currency" },
  { id: "marginPercent", label: "Margin %", engineMetric: "marginPercent", format: "percent" },
  { id: "quantity", label: "Quantity", engineMetric: "quantity", format: "number" },
  { id: "cases", label: "Cases", engineMetric: "cases", format: "number" },
  { id: "bottles", label: "Bottles", engineMetric: "bottles", format: "number" },
  { id: "invoices", label: "Invoices", engineMetric: "invoices", format: "integer" },
  { id: "creditNotes", label: "Credit Notes", engineMetric: "creditNotes", format: "currency" },
  { id: "averageInvoice", label: "Average Invoice", engineMetric: "averageTicket", format: "currency" },
  { id: "averageMargin", label: "Average Margin", engineMetric: "margin", format: "currency" },
  { id: "averageSellingPrice", label: "Average Selling Price", engineMetric: "averageTicket", format: "currency" },
  { id: "customers", label: "Customers", engineMetric: "clients", format: "integer" },
  { id: "products", label: "Products", engineMetric: "quantity", format: "integer" },
  { id: "suppliers", label: "Suppliers", engineMetric: "quantity", format: "integer" },
  { id: "salespersons", label: "Salespersons", engineMetric: "tickets", format: "integer" },
  { id: "stock", label: "Stock", engineMetric: "stock", format: "number" },
  {
    id: "growthPercent",
    label: "Growth %",
    engineMetric: "netRevenue",
    format: "percent",
    fromGrowth: true,
  },
  { id: "contributionPercent", label: "Contribution %", engineMetric: "netRevenue", format: "percent" },
  { id: "runningTotal", label: "Running Total", engineMetric: "netRevenue", format: "currency" },
];

export function getComparisonMetric(id: ComparisonMetricId): ComparisonMetric | undefined {
  return COMPARISON_METRICS.find((m) => m.id === id);
}
