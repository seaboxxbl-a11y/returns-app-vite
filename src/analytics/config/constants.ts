/**
 * Seaboxx Analytics — central constants (Sprint A1).
 * Configuration only. No runtime data access.
 */

/** Logical entity names used across Analytics. */
export const ANALYTICS_ENTITIES = {
  customer: "Customer",
  product: "Product",
  supplier: "Supplier",
  salesTransaction: "SalesTransaction",
  invoice: "Invoice",
  payment: "Payment",
  stockSnapshot: "StockSnapshot",
  warehouse: "Warehouse",
  collection: "Collection",
  brand: "Brand",
  salesperson: "Salesperson",
} as const;

export type AnalyticsEntityName =
  (typeof ANALYTICS_ENTITIES)[keyof typeof ANALYTICS_ENTITIES];

/** Named import pipelines (future). */
export const ANALYTICS_IMPORT_NAMES = {
  customerMaster: "Customer Master",
  journalDeVente: "Journal de Vente",
  releveDeCompte: "Relevé de Compte",
  liveStockGoodlands: "Live Stock Goodlands",
} as const;

export type AnalyticsImportName =
  (typeof ANALYTICS_IMPORT_NAMES)[keyof typeof ANALYTICS_IMPORT_NAMES];

/** Metric groups reserved for the future Analytics Engine. */
export const ANALYTICS_METRIC_GROUPS = {
  sales: "sales",
  credit: "credit",
  inventory: "inventory",
  customer: "customer",
  product: "product",
  supplier: "supplier",
  executive: "executive",
} as const;

export type AnalyticsMetricGroup =
  (typeof ANALYTICS_METRIC_GROUPS)[keyof typeof ANALYTICS_METRIC_GROUPS];

/** Dimension groups reserved for slicing future metrics. */
export const ANALYTICS_DIMENSION_GROUPS = {
  time: "time",
  customer: "customer",
  product: "product",
  supplier: "supplier",
  salesperson: "salesperson",
  brand: "brand",
  collection: "collection",
  warehouse: "warehouse",
  geography: "geography",
} as const;

export type AnalyticsDimensionGroup =
  (typeof ANALYTICS_DIMENSION_GROUPS)[keyof typeof ANALYTICS_DIMENSION_GROUPS];

/** Future chart type identifiers (no chart rendering in A1). */
export const ANALYTICS_CHART_TYPES = {
  bar: "bar",
  line: "line",
  area: "area",
  pie: "pie",
  donut: "donut",
  stackedBar: "stackedBar",
  table: "table",
} as const;

export type AnalyticsChartType =
  (typeof ANALYTICS_CHART_TYPES)[keyof typeof ANALYTICS_CHART_TYPES];

/** Future comparison modes (no comparison UI in A1). */
export const ANALYTICS_COMPARISON_MODES = {
  periodOverPeriod: "periodOverPeriod",
  yearOverYear: "yearOverYear",
  budgetVsActual: "budgetVsActual",
  warehouseVsWarehouse: "warehouseVsWarehouse",
} as const;

export type AnalyticsComparisonMode =
  (typeof ANALYTICS_COMPARISON_MODES)[keyof typeof ANALYTICS_COMPARISON_MODES];

/** Future dashboard identifiers (pages are placeholders only). */
export const ANALYTICS_DASHBOARD_IDS = {
  home: "analytics-home",
  sales: "analytics-sales",
  customers: "analytics-customers",
  products: "analytics-products",
  suppliers: "analytics-suppliers",
  credit: "analytics-credit",
  inventory: "analytics-inventory",
  executive: "analytics-executive",
  studio: "analytics-studio",
} as const;

export type AnalyticsDashboardId =
  (typeof ANALYTICS_DASHBOARD_IDS)[keyof typeof ANALYTICS_DASHBOARD_IDS];
