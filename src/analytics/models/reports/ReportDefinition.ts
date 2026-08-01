/**
 * Report definition — builder state → Query Engine (Sprint A8).
 */

import type { ReportColumn } from "./ReportColumn";
import type { ReportFilter } from "./ReportFilter";
import type { ReportGroupId } from "./ReportGroup";
import type { ReportLayout } from "./ReportLayout";
import type { ReportMetricId } from "./ReportMetric";

export type ReportTypeId =
  | "sales"
  | "customer"
  | "product"
  | "supplier"
  | "salesperson"
  | "warehouse"
  | "brand"
  | "category"
  | "stock"
  | "invoice"
  | "creditNote"
  | "payment"
  | "margin";

export type ReportSortDirection = "asc" | "desc";

export type ReportSort = {
  columnId: string;
  direction: ReportSortDirection;
};

export type ReportDefinition = {
  id?: string;
  name: string;
  description?: string;
  reportType: ReportTypeId;
  metrics: ReportMetricId[];
  groups: ReportGroupId[];
  columns: ReportColumn[];
  filters: ReportFilter;
  sort: ReportSort[];
  layout: ReportLayout;
  limit?: number;
  createdAt?: string;
  updatedAt?: string;
};

export function defaultReportLayout(): ReportLayout {
  return {
    showHeader: true,
    showFooter: true,
    showSummaryKpis: true,
    showTotals: true,
    pageSize: 25,
    density: "comfortable",
    orientation: "landscape",
    titleOverride: null,
    subtitle: null,
  };
}

export function createEmptyReportDefinition(): ReportDefinition {
  return {
    name: "Untitled Report",
    reportType: "sales",
    metrics: ["netRevenue", "margin", "marginPercent", "invoices"],
    groups: ["month"],
    columns: [],
    filters: {
      datePreset: "thisMonth",
      documentScope: "all",
      includeCreditNotes: true,
      documentType: "any",
    },
    sort: [{ columnId: "netRevenue", direction: "desc" }],
    layout: defaultReportLayout(),
    limit: 100,
  };
}

export const REPORT_TYPES: { id: ReportTypeId; label: string }[] = [
  { id: "sales", label: "Sales Report" },
  { id: "customer", label: "Customer Report" },
  { id: "product", label: "Product Report" },
  { id: "supplier", label: "Supplier Report" },
  { id: "salesperson", label: "Salesperson Report" },
  { id: "warehouse", label: "Warehouse Report" },
  { id: "brand", label: "Brand Report" },
  { id: "category", label: "Category Report" },
  { id: "stock", label: "Stock Report" },
  { id: "invoice", label: "Invoice Report" },
  { id: "creditNote", label: "Credit Note Report" },
  { id: "payment", label: "Payment Report" },
  { id: "margin", label: "Margin Report" },
];
