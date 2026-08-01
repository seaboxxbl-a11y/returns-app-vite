/**
 * Report Builder grouping dimensions (Sprint A8).
 */

import type { AnalyticsGroupId } from "../../services/query/queryTypes";

export type ReportGroupId =
  | "customer"
  | "product"
  | "supplier"
  | "brand"
  | "category"
  | "warehouse"
  | "salesperson"
  | "month"
  | "week"
  | "quarter"
  | "year"
  | "country"
  | "region";

export type ReportGroup = {
  id: ReportGroupId;
  label: string;
  engineGroup: AnalyticsGroupId;
};

export const REPORT_GROUPS: ReportGroup[] = [
  { id: "customer", label: "Customer", engineGroup: "customer" },
  { id: "product", label: "Product", engineGroup: "product" },
  { id: "supplier", label: "Supplier", engineGroup: "supplier" },
  { id: "brand", label: "Brand", engineGroup: "brand" },
  { id: "category", label: "Category", engineGroup: "category" },
  { id: "warehouse", label: "Warehouse", engineGroup: "warehouse" },
  { id: "salesperson", label: "Salesperson", engineGroup: "salesperson" },
  { id: "month", label: "Month", engineGroup: "month" },
  { id: "week", label: "Week", engineGroup: "week" },
  { id: "quarter", label: "Quarter", engineGroup: "quarter" },
  { id: "year", label: "Year", engineGroup: "year" },
  { id: "country", label: "Country", engineGroup: "country" },
  { id: "region", label: "Region", engineGroup: "country" },
];

export function getReportGroup(id: ReportGroupId): ReportGroup | undefined {
  return REPORT_GROUPS.find((g) => g.id === id);
}
