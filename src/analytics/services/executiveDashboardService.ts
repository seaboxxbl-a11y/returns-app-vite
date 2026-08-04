/**
 * Executive Dashboard service (Sprint A6).
 * Query construction + optional demo facts only when warehouse is empty.
 * All KPI / chart / table numbers come from buildDashboardCube (one filtered dataset).
 */

import type {
  AnalyticsFactRow,
  AnalyticsFilter,
  AnalyticsQuery,
  AnalyticsResult,
} from "./query/queryTypes";
import {
  buildDashboardCube,
  calculateFromFacts,
  type ValidationSnapshot,
} from "./query/calculationEngine";
import { loadAnalyticsFacts } from "./query/queryExecutor";
import { applyFilters } from "./query/filterEngine";
import { applyCreditNoteToMeasures } from "./query/creditNoteEngine";
import { toIsoDate } from "./query/queryHelpers";

export type ExecutiveDatePreset =
  | "today"
  | "yesterday"
  | "thisWeek"
  | "lastWeek"
  | "thisMonth"
  | "lastMonth"
  | "thisQuarter"
  | "lastQuarter"
  | "thisYear"
  | "lastYear"
  | "thisFiscalYear"
  | "lastFiscalYear"
  | "all"
  | "custom";

/** Comparison overlays on the same KPI cards / charts. */
export type ExecutiveComparisonMode =
  | "none"
  | "thisYearVsLastYear"
  | "thisMonthVsSameMonthLastYear"
  | "customVsCustom";

export type ExecutiveDashboardFilters = AnalyticsFilter & {
  preset?: ExecutiveDatePreset;
  comparisonMode?: ExecutiveComparisonMode;
  /** Custom Range A (when comparisonMode === customVsCustom). */
  compareFromA?: string | null;
  compareToA?: string | null;
  /** Custom Range B. */
  compareFromB?: string | null;
  compareToB?: string | null;
};

export type ExecutiveFilterOptions = {
  customers: string[];
  suppliers: string[];
  salespersons: string[];
  products: string[];
  brands: string[];
  collections: string[];
  customerTypes: string[];
  salesChannels: string[];
  rayons: string[];
};

const EXEC_METRICS: AnalyticsQuery["metrics"] = [
  "netRevenue",
  "grossRevenue",
  "creditNotes",
  "margin",
  "marginPercent",
  "invoices",
  "tickets",
  "clients",
  "averageTicket",
  "quantity",
  "averageSellingPrice",
  "averageMargin",
  "cost",
  "grossProfit",
];

function startOfWeek(d: Date): Date {
  const x = new Date(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Map UI presets to AnalyticsFilter date bounds (query construction only). */
export function filtersFromPreset(
  preset: ExecutiveDatePreset,
  custom?: { from?: string; to?: string },
  fiscalStartMonth = 7
): AnalyticsFilter {
  const now = new Date();
  const today = toIsoDate(now);

  const range = (from: Date, to: Date): AnalyticsFilter => ({
    dateFrom: toIsoDate(from),
    dateTo: toIsoDate(to),
    datePreset: "custom",
    fiscalYearStartMonth: fiscalStartMonth,
  });

  switch (preset) {
    case "today":
      return range(now, now);
    case "yesterday": {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      return range(y, y);
    }
    case "thisWeek":
      return range(startOfWeek(now), now);
    case "lastWeek": {
      const end = startOfWeek(now);
      end.setDate(end.getDate() - 1);
      const start = startOfWeek(end);
      return range(start, end);
    }
    case "thisMonth":
      return range(new Date(now.getFullYear(), now.getMonth(), 1), now);
    case "lastMonth": {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return range(start, end);
    }
    case "thisQuarter": {
      const q = Math.floor(now.getMonth() / 3) * 3;
      return range(new Date(now.getFullYear(), q, 1), now);
    }
    case "lastQuarter": {
      const q = Math.floor(now.getMonth() / 3) * 3 - 3;
      const start = new Date(now.getFullYear(), q, 1);
      const end = new Date(now.getFullYear(), q + 3, 0);
      return range(start, end);
    }
    case "thisYear":
      return range(new Date(now.getFullYear(), 0, 1), now);
    case "lastYear": {
      const y = now.getFullYear() - 1;
      return range(new Date(y, 0, 1), new Date(y, 11, 31));
    }
    case "thisFiscalYear": {
      const m = now.getMonth() + 1;
      const y =
        m >= fiscalStartMonth ? now.getFullYear() : now.getFullYear() - 1;
      return range(new Date(y, fiscalStartMonth - 1, 1), now);
    }
    case "lastFiscalYear": {
      const m = now.getMonth() + 1;
      const y =
        m >= fiscalStartMonth ? now.getFullYear() : now.getFullYear() - 1;
      const start = new Date(y - 1, fiscalStartMonth - 1, 1);
      const end = new Date(y, fiscalStartMonth - 1, 0);
      return range(start, end);
    }
    case "all":
      return {
        dateFrom: null,
        dateTo: null,
        datePreset: "custom",
        fiscalYearStartMonth: fiscalStartMonth,
      };
    case "custom":
      return {
        dateFrom: custom?.from || null,
        dateTo: custom?.to || today,
        datePreset: "custom",
        fiscalYearStartMonth: fiscalStartMonth,
      };
    default:
      return range(new Date(now.getFullYear(), now.getMonth(), 1), now);
  }
}

function distinctSorted(
  rows: AnalyticsFactRow[],
  pick: (r: AnalyticsFactRow) => string | null | undefined
): string[] {
  const set = new Set<string>();
  for (const r of rows) {
    const v = pick(r);
    if (v && v.trim() && v !== "Unknown") set.add(v.trim());
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function extractFilterOptions(
  facts: AnalyticsFactRow[]
): ExecutiveFilterOptions {
  // Prefer transactional facts for filter lists (sales / invoices / payments).
  const source = facts.filter(
    (f) => f.source === "sales" || f.source === "invoice" || f.source === "payment"
  );
  const pool = source.length ? source : facts;
  return {
    customers: distinctSorted(
      pool,
      (r) => r.customerName || r.customerCode
    ),
    suppliers: distinctSorted(facts, (r) => r.supplierName),
    salespersons: distinctSorted(pool, (r) => r.salesperson),
    products: distinctSorted(pool, (r) => r.productName || r.productCode),
    brands: distinctSorted(facts, (r) => r.brand),
    collections: distinctSorted(facts, (r) => r.collection),
    customerTypes: distinctSorted(pool, (r) => r.customerType),
    salesChannels: distinctSorted(pool, (r) => r.category),
    rayons: distinctSorted(facts, (r) => r.productGroup),
  };
}

function dimFilters(ui: ExecutiveDashboardFilters): AnalyticsFilter {
  return {
    suppliers: ui.suppliers,
    brands: ui.brands,
    collections: ui.collections,
    customers: ui.customers,
    customerTypes: ui.customerTypes,
    salesChannels: ui.salesChannels,
    salespersons: ui.salespersons,
    products: ui.products,
    productGroups: ui.productGroups,
    searchText: ui.searchText,
  };
}

/**
 * Resolve primary + comparison date windows for the executive comparison modes.
 * Reuses existing query metrics — does not redefine business formulas.
 */
export function resolveExecutiveComparison(
  ui: ExecutiveDashboardFilters
): {
  filters: AnalyticsFilter;
  comparison: AnalyticsQuery["comparison"];
  comparisonFilters?: AnalyticsFilter;
  comparisonLabel: string | null;
} {
  const dims = dimFilters(ui);
  const mode = ui.comparisonMode ?? "none";
  const now = new Date();

  if (mode === "thisYearVsLastYear") {
    const curStart = new Date(now.getFullYear(), 0, 1);
    const prevStart = new Date(now.getFullYear() - 1, 0, 1);
    const prevEnd = new Date(
      now.getFullYear() - 1,
      now.getMonth(),
      now.getDate()
    );
    return {
      filters: {
        ...dims,
        dateFrom: toIsoDate(curStart),
        dateTo: toIsoDate(now),
        datePreset: "custom",
      },
      comparison: "yearVsYear",
      comparisonFilters: {
        ...dims,
        dateFrom: toIsoDate(prevStart),
        dateTo: toIsoDate(prevEnd),
        datePreset: "custom",
      },
      comparisonLabel: "This Year vs Last Year",
    };
  }

  if (mode === "thisMonthVsSameMonthLastYear") {
    const curStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevStart = new Date(now.getFullYear() - 1, now.getMonth(), 1);
    const prevEnd = new Date(
      now.getFullYear() - 1,
      now.getMonth(),
      now.getDate()
    );
    // Cap previous end at last day of that month
    const lastPrev = new Date(now.getFullYear() - 1, now.getMonth() + 1, 0);
    const prevTo = prevEnd > lastPrev ? lastPrev : prevEnd;
    return {
      filters: {
        ...dims,
        dateFrom: toIsoDate(curStart),
        dateTo: toIsoDate(now),
        datePreset: "custom",
      },
      comparison: "customVsCustom",
      comparisonFilters: {
        ...dims,
        dateFrom: toIsoDate(prevStart),
        dateTo: toIsoDate(prevTo),
        datePreset: "custom",
      },
      comparisonLabel: "This Month vs Same Month Last Year",
    };
  }

  if (mode === "customVsCustom") {
    const today = toIsoDate(now);
    return {
      filters: {
        ...dims,
        dateFrom: ui.compareFromA || null,
        dateTo: ui.compareToA || today,
        datePreset: "custom",
      },
      comparison: "customVsCustom",
      comparisonFilters: {
        ...dims,
        dateFrom: ui.compareFromB || null,
        dateTo: ui.compareToB || today,
        datePreset: "custom",
      },
      comparisonLabel: "Custom Range A vs Custom Range B",
    };
  }

  // No comparison overlay — use date preset. Do NOT invent a previous window.
  const preset = ui.preset ?? "all";
  return {
    filters: {
      ...filtersFromPreset(preset, {
        from: ui.dateFrom || undefined,
        to: ui.dateTo || undefined,
      }),
      ...dims,
    },
    comparison: "none",
    comparisonLabel: null,
  };
}

export function buildExecutiveOverviewQuery(
  filters: AnalyticsFilter,
  comparison: AnalyticsQuery["comparison"] = "previousPeriod",
  comparisonFilters?: AnalyticsFilter
): Partial<AnalyticsQuery> {
  return {
    metrics: EXEC_METRICS,
    groupBy: ["month"],
    filters,
    comparison,
    comparisonFilters,
    limit: 24,
  };
}

export function buildExecutiveGroupedQuery(
  filters: AnalyticsFilter,
  groupBy: AnalyticsQuery["groupBy"],
  comparison: AnalyticsQuery["comparison"] = "none",
  comparisonFilters?: AnalyticsFilter
): Partial<AnalyticsQuery> {
  return {
    metrics: ["netRevenue", "margin", "quantity", "tickets", "clients"],
    groupBy,
    filters,
    comparison,
    comparisonFilters,
    limit: 10,
  };
}

function fact(
  partial: Partial<AnalyticsFactRow> & { invoiceNumber: string; amount: number }
): AnalyticsFactRow {
  const signed = applyCreditNoteToMeasures(partial.invoiceNumber, {
    amount: partial.amount,
    margin: partial.margin ?? partial.amount * 0.28,
    quantity: partial.quantity ?? 10,
    cases: partial.cases ?? 2,
    bottles: partial.bottles ?? 12,
  });
  return {
    date: partial.date ?? "2026-01-15",
    invoiceNumber: partial.invoiceNumber,
    documentKind: signed.kind,
    sign: signed.sign,
    customerCode: partial.customerCode ?? "C001",
    customerName: partial.customerName ?? "Demo Customer",
    customerType: partial.customerType ?? "Retail",
    customerCategory: partial.customerCategory ?? "A",
    supplierName: partial.supplierName ?? "Demo Supplier",
    productCode: partial.productCode ?? "P001",
    productName: partial.productName ?? "Demo Product",
    productGroup: partial.productGroup ?? "Core",
    brand: partial.brand ?? "Seaboxx",
    collection: partial.collection ?? "Classic",
    salesperson: partial.salesperson ?? "Demo Rep",
    country: partial.country ?? "Mauritius",
    warehouse: partial.warehouse ?? "GOODLANDS",
    category: partial.category ?? "General",
    unitPrice: partial.unitPrice ?? 0,
    discount: partial.discount ?? 0,
    cost: partial.cost ?? 0,
    unitCost: partial.unitCost ?? 0,
    rawAmount: signed.rawAmount,
    amount: signed.amount,
    rawMargin: signed.rawMargin,
    margin: signed.margin,
    rawQuantity: signed.rawQuantity,
    quantity: signed.quantity,
    rawCases: signed.rawCases,
    cases: signed.cases,
    rawBottles: signed.rawBottles,
    bottles: signed.bottles,
    ticketCount: 1,
    outstanding: partial.outstanding ?? 0,
    paymentAmount: 0,
    stockQty: 0,
    inventoryValue: 0,
    source: "sales",
  };
}

/** Demo facts for empty warehouse — never used when ax_* data exists. */
export function buildExecutiveDemoFacts(): AnalyticsFactRow[] {
  const customers = [
    ["C101", "Ocean Retail Ltd", "Retail"],
    ["C102", "Harbour Hotels", "HORECA"],
    ["C103", "Island Wholesale", "Wholesale"],
    ["C104", "Coral Boutique", "Retail"],
    ["C105", "Palm Resorts", "HORECA"],
  ] as const;
  const suppliers = [
    "Maison Nord",
    "Vineyard Co",
    "Atlantic Spirits",
    "Local Farms",
  ];
  const collections = ["Classic", "Premium", "Seasonal", "Reserve"];
  const brands = ["Seaboxx", "Atoll", "Lagoon"];
  const reps = ["A. Persand", "S. Ram", "N. Joy"];
  const products = [
    ["P201", "Red Blend 75cl"],
    ["P202", "White Reserve"],
    ["P203", "Sparkling Brut"],
    ["P204", "Rosé Summer"],
    ["P205", "Whisky 12yo"],
  ] as const;

  const rows: AnalyticsFactRow[] = [];
  const start = new Date();
  start.setMonth(start.getMonth() - 11);
  start.setDate(1);

  for (let m = 0; m < 12; m++) {
    const month = new Date(start.getFullYear(), start.getMonth() + m, 8);
    for (let i = 0; i < 18; i++) {
      const c = customers[i % customers.length];
      const p = products[i % products.length];
      const day = new Date(month);
      day.setDate(5 + (i % 20));
      const inv = `V${String(300000 + m * 100 + i).padStart(6, "0")}`;
      rows.push(
        fact({
          date: toIsoDate(day),
          invoiceNumber: inv,
          amount: 8000 + (m + 1) * 1200 + i * 350,
          margin: 2500 + m * 200 + i * 40,
          quantity: 20 + i,
          customerCode: c[0],
          customerName: c[1],
          customerType: c[2],
          supplierName: suppliers[i % suppliers.length],
          collection: collections[i % collections.length],
          brand: brands[i % brands.length],
          salesperson: reps[i % reps.length],
          productCode: p[0],
          productName: p[1],
        })
      );
      if (i % 7 === 0) {
        rows.push(
          fact({
            date: toIsoDate(day),
            invoiceNumber: `R${String(1000 + m * 10 + i).padStart(6, "0")}`,
            amount: 1000 + i * 50,
            margin: 200,
            quantity: 2,
            customerCode: c[0],
            customerName: c[1],
            customerType: c[2],
            supplierName: suppliers[i % suppliers.length],
            collection: collections[i % collections.length],
            brand: brands[i % brands.length],
            salesperson: reps[i % reps.length],
            productCode: p[0],
            productName: p[1],
          })
        );
      }
    }
  }
  return rows;
}

export type ExecutiveDashboardBundle = {
  overview: AnalyticsResult;
  byCustomer: AnalyticsResult;
  bySupplier: AnalyticsResult;
  byProduct: AnalyticsResult;
  byCollection: AnalyticsResult;
  byCustomerType: AnalyticsResult;
  /** Sales Channel (row.category / canal) — Journal has no salesperson. */
  bySalesChannel: AnalyticsResult;
  /** @deprecated Prefer bySalesChannel. Kept briefly for compatibility. */
  bySalesperson: AnalyticsResult;
  /** Filtered sales/invoice lines behind every widget (for drill-down). */
  filteredTransactions: import("./query/queryTypes").AnalyticsFactRow[];
  usingDemoData: boolean;
  filterOptions: ExecutiveFilterOptions;
  comparisonLabel: string | null;
  factCount: number;
  salesFactCount: number;
  /** Dev validation snapshot — same filtered dataset as every widget. */
  validation: ValidationSnapshot;
};

/**
 * Load executive dashboard from ONE filtered transaction dataset.
 * All KPIs, charts, and tables are projections of that dataset.
 */
export async function loadExecutiveDashboard(
  uiFilters: ExecutiveDashboardFilters
): Promise<ExecutiveDashboardBundle> {
  const liveFacts = await loadAnalyticsFacts();
  const salesFactCount = liveFacts.filter((f) => f.source === "sales").length;
  const usingDemoData = liveFacts.length === 0;
  const facts = usingDemoData ? buildExecutiveDemoFacts() : liveFacts;
  const filterOptions = extractFilterOptions(facts);

  const resolved = resolveExecutiveComparison(uiFilters);
  const { filters, comparisonFilters, comparisonLabel } = resolved;

  const uiMode = uiFilters.comparisonMode ?? "none";
  const comparing = uiMode !== "none";

  // When live sales exist but the date preset yields zero sales rows, widen to all dates.
  let base = filters;
  if (
    !usingDemoData &&
    !comparing &&
    salesFactCount > 0 &&
    (filters.dateFrom || filters.dateTo)
  ) {
    const salesRows = facts.filter((f) => f.source === "sales");
    const inView = applyFilters(salesRows, filters);
    if (inView.length === 0) {
      base = { ...filters, dateFrom: null, dateTo: null };
    }
  }

  const cube = buildDashboardCube({
    facts,
    filters: base,
    comparisonFilters: comparing ? comparisonFilters : undefined,
    comparing,
    overviewMetrics: EXEC_METRICS,
    groupedMetrics: [
      "netRevenue",
      "grossRevenue",
      "margin",
      "marginPercent",
      "quantity",
      "tickets",
      "invoices",
      "clients",
      "averageTicket",
      "averageSellingPrice",
      "averageMargin",
      "cost",
      "grossProfit",
    ],
  });

  // Sales Channel chart — project already-filtered cube rows by category.
  // Uses calculateFromFacts (existing API); does not change KPI formulas.
  const bySalesChannel = calculateFromFacts({
    facts: cube.filteredTransactions,
    metrics: [
      "netRevenue",
      "grossRevenue",
      "margin",
      "marginPercent",
      "quantity",
      "tickets",
      "invoices",
      "clients",
      "averageTicket",
    ],
    groupBy: ["category"],
    limit: 100,
  });

  return {
    overview: cube.overview,
    byCustomer: cube.byCustomer,
    bySupplier: cube.bySupplier,
    byProduct: cube.byProduct,
    byCollection: cube.byCollection,
    byCustomerType: cube.byCustomerType,
    bySalesChannel,
    bySalesperson: bySalesChannel,
    filteredTransactions: cube.filteredTransactions,
    usingDemoData,
    filterOptions,
    comparisonLabel: comparing ? comparisonLabel : null,
    factCount: liveFacts.length,
    salesFactCount,
    validation: cube.validation,
  };
}
