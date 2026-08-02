/**
 * Executive Dashboard service (Sprint A6).
 * Query construction + demo facts only. No metric calculations.
 */

import type {
  AnalyticsFactRow,
  AnalyticsFilter,
  AnalyticsQuery,
  AnalyticsResult,
} from "../query/queryTypes";
import { runAnalyticsQuery } from "../query/queryEngine";
import { applyCreditNoteToMeasures } from "../query/creditNoteEngine";

export type ExecutiveDatePreset =
  | "today"
  | "yesterday"
  | "thisWeek"
  | "lastWeek"
  | "thisMonth"
  | "lastMonth"
  | "thisQuarter"
  | "lastQuarter"
  | "thisFiscalYear"
  | "lastFiscalYear"
  | "custom";

export type ExecutiveDashboardFilters = AnalyticsFilter & {
  preset?: ExecutiveDatePreset;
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
];

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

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
  const today = iso(now);

  const range = (from: Date, to: Date): AnalyticsFilter => ({
    dateFrom: iso(from),
    dateTo: iso(to),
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
    case "thisFiscalYear": {
      const m = now.getMonth() + 1;
      const y = m >= fiscalStartMonth ? now.getFullYear() : now.getFullYear() - 1;
      return range(new Date(y, fiscalStartMonth - 1, 1), now);
    }
    case "lastFiscalYear": {
      const m = now.getMonth() + 1;
      const y = m >= fiscalStartMonth ? now.getFullYear() : now.getFullYear() - 1;
      const start = new Date(y - 1, fiscalStartMonth - 1, 1);
      const end = new Date(y, fiscalStartMonth - 1, 0);
      return range(start, end);
    }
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

export function buildExecutiveOverviewQuery(
  filters: AnalyticsFilter
): Partial<AnalyticsQuery> {
  return {
    metrics: EXEC_METRICS,
    groupBy: ["month"],
    filters,
    comparison: "previousPeriod",
    limit: 24,
  };
}

export function buildExecutiveGroupedQuery(
  filters: AnalyticsFilter,
  groupBy: AnalyticsQuery["groupBy"]
): Partial<AnalyticsQuery> {
  return {
    metrics: ["netRevenue", "margin", "quantity", "tickets", "clients"],
    groupBy,
    filters,
    comparison: "none",
    limit: 10,
  };
}

function fact(partial: Partial<AnalyticsFactRow> & { invoiceNumber: string; amount: number }): AnalyticsFactRow {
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

/** Demo facts for empty warehouse — consumed only via runAnalyticsQuery({ facts }). */
export function buildExecutiveDemoFacts(): AnalyticsFactRow[] {
  const customers = [
    ["C101", "Ocean Retail Ltd", "Retail"],
    ["C102", "Harbour Hotels", "HORECA"],
    ["C103", "Island Wholesale", "Wholesale"],
    ["C104", "Coral Boutique", "Retail"],
    ["C105", "Palm Resorts", "HORECA"],
  ] as const;
  const suppliers = ["Maison Nord", "Vineyard Co", "Atlantic Spirits", "Local Farms"];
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
          date: iso(day),
          invoiceNumber: inv,
          amount: 8000 + ((m + 1) * 1200) + i * 350,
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
            date: iso(day),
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
  bySalesperson: AnalyticsResult;
  usingDemoData: boolean;
};

/**
 * Load executive dashboard datasets exclusively via runAnalyticsQuery.
 */
export async function loadExecutiveDashboard(
  uiFilters: ExecutiveDashboardFilters
): Promise<ExecutiveDashboardBundle> {
  const preset = uiFilters.preset ?? "thisMonth";
  const base = {
    ...filtersFromPreset(preset, {
      from: uiFilters.dateFrom || undefined,
      to: uiFilters.dateTo || undefined,
    }),
    suppliers: uiFilters.suppliers,
    brands: uiFilters.brands,
    collections: uiFilters.collections,
    customers: uiFilters.customers,
    customerTypes: uiFilters.customerTypes,
    salespersons: uiFilters.salespersons,
    products: uiFilters.products,
    searchText: uiFilters.searchText,
  };

  // Probe live data volume without demo
  const probe = await runAnalyticsQuery(
    buildExecutiveOverviewQuery(base),
    { skipCache: true }
  );

  const usingDemoData = probe.summary.rowCount === 0;
  const facts = usingDemoData ? buildExecutiveDemoFacts() : undefined;
  const opts = facts ? { facts, skipCache: true } : { skipCache: true };

  const [
    overview,
    byCustomer,
    bySupplier,
    byProduct,
    byCollection,
    byCustomerType,
    bySalesperson,
  ] = await Promise.all([
    runAnalyticsQuery(buildExecutiveOverviewQuery(base), opts),
    runAnalyticsQuery(buildExecutiveGroupedQuery(base, ["customer"]), opts),
    runAnalyticsQuery(buildExecutiveGroupedQuery(base, ["supplier"]), opts),
    runAnalyticsQuery(buildExecutiveGroupedQuery(base, ["product"]), opts),
    runAnalyticsQuery(buildExecutiveGroupedQuery(base, ["collection"]), opts),
    runAnalyticsQuery(buildExecutiveGroupedQuery(base, ["customerType"]), opts),
    runAnalyticsQuery(buildExecutiveGroupedQuery(base, ["salesperson"]), opts),
  ]);

  return {
    overview,
    byCustomer,
    bySupplier,
    byProduct,
    byCollection,
    byCustomerType,
    bySalesperson,
    usingDemoData,
  };
}
