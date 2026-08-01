/**
 * Comparison Studio dimensions (Sprint A7).
 * Multiple dimensions may be selected at once.
 */

import type { AnalyticsGroupId } from "../../services/query/queryTypes";

export type ComparisonDimensionId =
  | "customer"
  | "supplier"
  | "product"
  | "brand"
  | "collection"
  | "salesperson"
  | "clientCategory"
  | "productGroup"
  | "warehouse"
  | "month"
  | "quarter"
  | "year"
  | "week"
  | "day";

export type ComparisonDimension = {
  id: ComparisonDimensionId;
  label: string;
  engineGroup: AnalyticsGroupId;
};

export const COMPARISON_DIMENSIONS: ComparisonDimension[] = [
  { id: "customer", label: "Customer", engineGroup: "customer" },
  { id: "supplier", label: "Supplier", engineGroup: "supplier" },
  { id: "product", label: "Product", engineGroup: "product" },
  { id: "brand", label: "Brand", engineGroup: "brand" },
  { id: "collection", label: "Collection", engineGroup: "collection" },
  { id: "salesperson", label: "Salesperson", engineGroup: "salesperson" },
  { id: "clientCategory", label: "Client Category", engineGroup: "category" },
  { id: "productGroup", label: "Product Group", engineGroup: "category" },
  { id: "warehouse", label: "Warehouse", engineGroup: "warehouse" },
  { id: "day", label: "Day", engineGroup: "day" },
  { id: "week", label: "Week", engineGroup: "week" },
  { id: "month", label: "Month", engineGroup: "month" },
  { id: "quarter", label: "Quarter", engineGroup: "quarter" },
  { id: "year", label: "Year", engineGroup: "year" },
];

export function getComparisonDimension(
  id: ComparisonDimensionId
): ComparisonDimension | undefined {
  return COMPARISON_DIMENSIONS.find((d) => d.id === id);
}
