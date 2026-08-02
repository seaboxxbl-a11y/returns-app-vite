/**
 * Analytics query type definitions (Sprint A5).
 */

export type AnalyticsMetricId =
  | "revenue"
  | "grossRevenue"
  | "creditNotes"
  | "netRevenue"
  | "margin"
  | "marginPercent"
  | "quantity"
  | "cases"
  | "bottles"
  | "tickets"
  | "averageTicket"
  | "clients"
  | "invoices"
  | "outstanding"
  | "payments"
  | "stock"
  | "inventoryValue"
  | "averageSellingPrice"
  | "averageMargin"
  | "cost"
  | "grossProfit";

export type AnalyticsGroupId =
  | "day"
  | "week"
  | "month"
  | "quarter"
  | "year"
  | "customer"
  | "supplier"
  | "product"
  | "brand"
  | "collection"
  | "salesperson"
  | "country"
  | "warehouse"
  | "category"
  | "customerType";

export type AnalyticsDatePreset =
  | "custom"
  | "week"
  | "month"
  | "quarter"
  | "year"
  | "fiscalYear";

export type AnalyticsComparisonMode =
  | "monthVsMonth"
  | "yearVsYear"
  | "fiscalYearVsFiscalYear"
  | "weekVsWeek"
  | "customVsCustom"
  | "rolling3Months"
  | "rolling6Months"
  | "rolling12Months"
  | "previousPeriod"
  | "none";

export type AnalyticsFilter = {
  dateFrom?: string | null;
  dateTo?: string | null;
  datePreset?: AnalyticsDatePreset | null;
  /** Fiscal year start month 1–12 (default July = 7 for Seaboxx). */
  fiscalYearStartMonth?: number;
  suppliers?: string[];
  brands?: string[];
  collections?: string[];
  customers?: string[];
  customerCodes?: string[];
  customerTypes?: string[];
  customerCategories?: string[];
  salespersons?: string[];
  products?: string[];
  productCodes?: string[];
  productGroups?: string[];
  countries?: string[];
  warehouses?: string[];
  invoices?: string[];
  payments?: string[];
  stockOnly?: boolean;
  searchText?: string | null;
};

export type AnalyticsQuery = {
  id?: string;
  metrics: AnalyticsMetricId[];
  groupBy?: AnalyticsGroupId[];
  filters?: AnalyticsFilter;
  comparison?: AnalyticsComparisonMode;
  comparisonFilters?: AnalyticsFilter;
  /** Limit series/table rows (after aggregation). */
  limit?: number;
  includeRawDataset?: boolean;
};

export type AnalyticsKPI = {
  id: AnalyticsMetricId | string;
  label: string;
  value: number;
  previousValue?: number | null;
  growthPercent?: number | null;
  format: "number" | "currency" | "percent" | "integer";
  isNegativeImpact?: boolean;
};

export type AnalyticsSeriesPoint = {
  label: string;
  key: string;
  values: Record<string, number>;
  previousValues?: Record<string, number>;
  growthPercent?: Record<string, number | null>;
};

export type AnalyticsSeries = {
  id: string;
  name: string;
  points: AnalyticsSeriesPoint[];
};

export type AnalyticsResultSummary = {
  totals: Record<string, number>;
  previousTotals?: Record<string, number>;
  growthPercent?: Record<string, number | null>;
  rowCount: number;
  filteredRowCount: number;
  groupCount: number;
};

export type AnalyticsResult = {
  query: AnalyticsQuery;
  dataset: AnalyticsFactRow[];
  summary: AnalyticsResultSummary;
  kpis: AnalyticsKPI[];
  totals: Record<string, number>;
  labels: string[];
  series: AnalyticsSeries[];
  comparisonValues: Record<string, number>;
  growthPercent: Record<string, number | null>;
  negativeValues: Record<string, number>;
  chartReady: {
    categories: string[];
    series: { name: string; data: number[] }[];
  };
  tableReady: {
    columns: string[];
    rows: Record<string, string | number | null>[];
  };
  meta: {
    durationMs: number;
    cacheHit: boolean;
    creditNotesApplied: boolean;
    generatedAt: string;
  };
};

/**
 * Normalised fact row used by the Query Engine.
 * Signed metrics already apply V/R credit-note rules.
 */
export type AnalyticsFactRow = {
  date: string | null;
  invoiceNumber: string | null;
  documentKind: "sale" | "creditNote" | "other";
  sign: 1 | -1;
  customerCode: string | null;
  customerName: string | null;
  customerType: string | null;
  customerCategory: string | null;
  supplierName: string | null;
  productCode: string | null;
  productName: string | null;
  productGroup: string | null;
  brand: string | null;
  collection: string | null;
  salesperson: string | null;
  country: string | null;
  warehouse: string | null;
  /** Sales channel / canal (Journal CANAL_DE_VENTE). */
  category: string | null;
  unitPrice: number;
  discount: number;
  /** Line cost (DPA_TOTAL_HT). */
  cost: number;
  unitCost: number;
  /** Raw (unsigned) amount from source. */
  rawAmount: number;
  /** Signed net contribution (credit notes negative). */
  amount: number;
  rawMargin: number;
  margin: number;
  rawQuantity: number;
  quantity: number;
  rawCases: number;
  cases: number;
  rawBottles: number;
  bottles: number;
  ticketCount: number;
  outstanding: number;
  paymentAmount: number;
  stockQty: number;
  inventoryValue: number;
  source: "sales" | "invoice" | "payment" | "stock";
};
