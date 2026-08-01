/**
 * Report Builder metrics catalog (Sprint A8).
 * Maps to Query Engine metric ids — no calculations.
 */

import type { AnalyticsMetricId } from "../../services/query/queryTypes";

export type ReportMetricId =
  | "revenue"
  | "grossRevenue"
  | "netRevenue"
  | "margin"
  | "marginPercent"
  | "invoices"
  | "creditNotes"
  | "cases"
  | "bottles"
  | "litres"
  | "quantity"
  | "customers"
  | "products"
  | "suppliers"
  | "averageInvoice"
  | "averageSellingPrice"
  | "averageMargin"
  | "totalPayments"
  | "outstandingBalance";

export type ReportMetric = {
  id: ReportMetricId;
  label: string;
  engineMetric: AnalyticsMetricId;
  format: "number" | "currency" | "percent" | "integer";
};

export const REPORT_METRICS: ReportMetric[] = [
  { id: "revenue", label: "Revenue", engineMetric: "netRevenue", format: "currency" },
  { id: "grossRevenue", label: "Gross Revenue", engineMetric: "grossRevenue", format: "currency" },
  { id: "netRevenue", label: "Net Revenue", engineMetric: "netRevenue", format: "currency" },
  { id: "margin", label: "Margin", engineMetric: "margin", format: "currency" },
  { id: "marginPercent", label: "Margin %", engineMetric: "marginPercent", format: "percent" },
  { id: "invoices", label: "Invoices", engineMetric: "invoices", format: "integer" },
  { id: "creditNotes", label: "Credit Notes", engineMetric: "creditNotes", format: "currency" },
  { id: "cases", label: "Cases", engineMetric: "cases", format: "number" },
  { id: "bottles", label: "Bottles", engineMetric: "bottles", format: "number" },
  { id: "litres", label: "Litres", engineMetric: "quantity", format: "number" },
  { id: "quantity", label: "Quantity", engineMetric: "quantity", format: "number" },
  { id: "customers", label: "Customers", engineMetric: "clients", format: "integer" },
  { id: "products", label: "Products", engineMetric: "quantity", format: "integer" },
  { id: "suppliers", label: "Suppliers", engineMetric: "quantity", format: "integer" },
  { id: "averageInvoice", label: "Average Invoice", engineMetric: "averageTicket", format: "currency" },
  { id: "averageSellingPrice", label: "Average Selling Price", engineMetric: "averageTicket", format: "currency" },
  { id: "averageMargin", label: "Average Margin", engineMetric: "margin", format: "currency" },
  { id: "totalPayments", label: "Total Payments", engineMetric: "payments", format: "currency" },
  { id: "outstandingBalance", label: "Outstanding Balance", engineMetric: "outstanding", format: "currency" },
];

export function getReportMetric(id: ReportMetricId): ReportMetric | undefined {
  return REPORT_METRICS.find((m) => m.id === id);
}
