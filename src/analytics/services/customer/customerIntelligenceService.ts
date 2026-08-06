/**
 * Customer Intelligence loader — aggregates existing Analytics facts for one customer.
 * Uses calculation engine metrics only; no Firestore or formula changes.
 */

import {
  buildExecutiveDemoFacts,
  extractFilterOptions,
  resolveExecutiveComparison,
  type ExecutiveDashboardFilters,
  type ExecutiveFilterOptions,
} from "../executiveDashboardService";
import {
  applyDateFilters,
  applyDimensionalFilters,
} from "../query/filterEngine";
import { groupRows } from "../query/groupEngine";
import {
  aggregateMetrics,
  finalizeMetrics,
  createAccumulator,
  accumulateRow,
} from "../query/metricCalculator";
import { loadAnalyticsFacts } from "../query/queryExecutor";
import {
  parseIsoDate,
  toIsoDate,
} from "../query/queryHelpers";
import type { AnalyticsFactRow, AnalyticsFilter } from "../query/queryTypes";
import {
  buildCustomerInsights,
  pctChange,
  trendFromChange,
} from "./customerInsightEngine";
import type {
  CustomerActivityRow,
  CustomerCollectionRow,
  CustomerIntelligenceBundle,
  CustomerLostProductRow,
  CustomerOverview,
  CustomerProductRow,
  CustomerTrendPoint,
  CustomerYearSeries,
  TrendDirection,
} from "./customerIntelligenceTypes";

const METRICS = [
  "grossRevenue",
  "netRevenue",
  "margin",
  "marginPercent",
  "quantity",
  "tickets",
  "invoices",
  "averageTicket",
] as const;

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function salesRows(rows: AnalyticsFactRow[]): AnalyticsFactRow[] {
  return rows.filter(
    (r) =>
      r.source === "sales" ||
      r.documentKind === "sale" ||
      r.documentKind === "creditNote"
  );
}

function productKey(row: AnalyticsFactRow): string {
  return row.productCode || row.productName || "unknown";
}

function productLabel(row: AnalyticsFactRow): string {
  return row.productName || row.productCode || "Unknown";
}

function periodBounds(filters: AnalyticsFilter): {
  from: string | null;
  to: string | null;
} {
  return { from: filters.dateFrom ?? null, to: filters.dateTo ?? null };
}

function previousPeriodFilters(
  filters: AnalyticsFilter
): AnalyticsFilter | null {
  const { from, to } = periodBounds(filters);
  const now = new Date();

  if (!from || !to) {
    const curEnd = to ?? toIsoDate(now);
    const curStartDate = new Date(now);
    curStartDate.setDate(curStartDate.getDate() - 90);
    const curStart = from ?? toIsoDate(curStartDate);
    const start = parseIsoDate(curStart);
    const end = parseIsoDate(curEnd);
    if (!start || !end) return null;
    const prevEnd = new Date(start);
    prevEnd.setDate(prevEnd.getDate() - 1);
    const days =
      Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    const prevStart = new Date(prevEnd);
    prevStart.setDate(prevStart.getDate() - days + 1);
    return {
      ...filters,
      dateFrom: toIsoDate(prevStart),
      dateTo: toIsoDate(prevEnd),
    };
  }

  const start = parseIsoDate(from);
  const end = parseIsoDate(to);
  if (!start || !end) return null;
  const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  const prevEnd = new Date(start);
  prevEnd.setDate(prevEnd.getDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevStart.getDate() - days + 1);
  return {
    ...filters,
    dateFrom: toIsoDate(prevStart),
    dateTo: toIsoDate(prevEnd),
  };
}

function lostProductsPeriod(filters: AnalyticsFilter): {
  from: string;
  to: string;
} {
  const { from, to } = periodBounds(filters);
  const now = new Date();
  if (from && to) return { from, to };
  const end = to ?? toIsoDate(now);
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() - 90);
  return { from: from ?? toIsoDate(startDate), to: end };
}

function trendPoints(
  rows: AnalyticsFactRow[],
  groupBy: "month" | "week" | "year"
): CustomerTrendPoint[] {
  const { series } = groupRows(rows, [groupBy], [...METRICS]);
  const points = series[0]?.points ?? [];
  return points.map((p) => ({
    key: p.key,
    label: p.label,
    revenue: p.values.netRevenue ?? 0,
    margin: p.values.margin ?? 0,
    quantity: p.values.quantity ?? 0,
  }));
}

function buildYearComparison(
  dimRows: AnalyticsFactRow[]
): CustomerYearSeries[] {
  const currentYear = new Date().getFullYear();
  const years = [currentYear, currentYear - 1, currentYear - 2];
  const sales = salesRows(dimRows);

  return years.map((year) => {
    const yearStart = `${year}-01-01`;
    const yearEnd = `${year}-12-31`;
    const yearRows = applyDateFilters(sales, yearStart, yearEnd);
    const monthly = new Map<number, number>();

    for (const row of yearRows) {
      const d = row.date ? parseIsoDate(row.date) : null;
      if (!d || d.getFullYear() !== year) continue;
      const m = d.getMonth();
      monthly.set(m, (monthly.get(m) ?? 0) + (row.amount ?? 0));
    }

    return {
      year,
      label: String(year),
      points: MONTH_LABELS.map((monthLabel, idx) => ({
        month: idx + 1,
        monthLabel,
        revenue: monthly.get(idx) ?? 0,
      })),
    };
  });
}

function productMap(
  rows: AnalyticsFactRow[]
): Map<string, { label: string; metrics: Record<string, number> }> {
  const map = new Map<
    string,
    { label: string; acc: ReturnType<typeof createAccumulator> }
  >();
  for (const row of rows) {
    const key = productKey(row);
    let bucket = map.get(key);
    if (!bucket) {
      bucket = { label: productLabel(row), acc: createAccumulator() };
      map.set(key, bucket);
    }
    accumulateRow(bucket.acc, row);
  }
  const out = new Map<string, { label: string; metrics: Record<string, number> }>();
  for (const [key, b] of map) {
    out.set(key, {
      label: b.label,
      metrics: finalizeMetrics(b.acc, [...METRICS]),
    });
  }
  return out;
}

function collectionMap(
  rows: AnalyticsFactRow[]
): Map<string, { label: string; revenue: number }> {
  const map = new Map<string, { label: string; acc: ReturnType<typeof createAccumulator> }>();
  for (const row of rows) {
    const key = row.collection || "Unknown";
    let bucket = map.get(key);
    if (!bucket) {
      bucket = { label: row.collection || "Unknown", acc: createAccumulator() };
      map.set(key, bucket);
    }
    accumulateRow(bucket.acc, row);
  }
  const out = new Map<string, { label: string; revenue: number }>();
  for (const [key, b] of map) {
    out.set(key, {
      label: b.label,
      revenue: finalizeMetrics(b.acc, ["netRevenue"]).netRevenue ?? 0,
    });
  }
  return out;
}

function trendForValue(current: number, previous: number): TrendDirection {
  const change = pctChange(current, previous);
  return trendFromChange(change, 8);
}

function buildOverview(
  profileRows: AnalyticsFactRow[],
  periodRows: AnalyticsFactRow[],
  customerName: string,
  filters: AnalyticsFilter
): CustomerOverview {
  const sales = salesRows(profileRows);
  const sample =
    sales.find((r) => r.customerName === customerName) ?? sales[0] ?? null;

  let firstPurchase: string | null = null;
  let lastPurchase: string | null = null;
  for (const row of sales) {
    if (!row.date) continue;
    if (!firstPurchase || row.date < firstPurchase) firstPurchase = row.date;
    if (!lastPurchase || row.date > lastPurchase) lastPurchase = row.date;
  }

  const periodMetrics = aggregateMetrics(periodRows, [...METRICS]);
  const tickets = periodMetrics.tickets ?? 0;
  const netRevenue = periodMetrics.netRevenue ?? 0;

  let monthsInPeriod = 1;
  const { from, to } = periodBounds(filters);
  if (from && to) {
    const start = parseIsoDate(from);
    const end = parseIsoDate(to);
    if (start && end) {
      monthsInPeriod = Math.max(
        1,
        (end.getFullYear() - start.getFullYear()) * 12 +
          (end.getMonth() - start.getMonth()) +
          1
      );
    }
  } else if (periodRows.length) {
    const dates = periodRows
      .map((r) => r.date)
      .filter(Boolean)
      .sort() as string[];
    if (dates.length >= 2) {
      const start = parseIsoDate(dates[0]);
      const end = parseIsoDate(dates[dates.length - 1]);
      if (start && end) {
        monthsInPeriod = Math.max(
          1,
          (end.getFullYear() - start.getFullYear()) * 12 +
            (end.getMonth() - start.getMonth()) +
            1
        );
      }
    }
  }

  return {
    customerName: sample?.customerName ?? customerName,
    customerCode: sample?.customerCode ?? null,
    customerType: sample?.customerType ?? null,
    salesRepresentative: sample?.salesperson ?? null,
    firstPurchase,
    lastPurchase,
    totalPurchases: tickets,
    totalRevenue: netRevenue,
    totalMargin: periodMetrics.margin ?? 0,
    averageMarginPercent: periodMetrics.marginPercent ?? 0,
    averageOrderValue: periodMetrics.averageTicket ?? 0,
    averageMonthlySpend: netRevenue / monthsInPeriod,
  };
}

function buildTopProducts(
  periodRows: AnalyticsFactRow[],
  previousRows: AnalyticsFactRow[]
): CustomerProductRow[] {
  const current = productMap(periodRows);
  const previous = productMap(previousRows);

  const rows: CustomerProductRow[] = [...current.entries()].map(
    ([key, cur]) => ({
      key,
      product: cur.label,
      revenue: cur.metrics.netRevenue ?? 0,
      quantity: cur.metrics.quantity ?? 0,
      marginPercent: cur.metrics.marginPercent ?? 0,
      trend: trendForValue(
        cur.metrics.netRevenue ?? 0,
        previous.get(key)?.metrics.netRevenue ?? 0
      ),
    })
  );

  return rows.sort((a, b) => b.revenue - a.revenue).slice(0, 25);
}

function buildCollections(
  periodRows: AnalyticsFactRow[],
  previousRows: AnalyticsFactRow[]
): CustomerCollectionRow[] {
  const current = collectionMap(periodRows);
  const previous = collectionMap(previousRows);
  const total = [...current.values()].reduce((s, c) => s + c.revenue, 0);

  return [...current.entries()]
    .map(([key, cur]) => ({
      key,
      collection: cur.label,
      revenue: cur.revenue,
      sharePercent: total > 0 ? (cur.revenue / total) * 100 : 0,
      trend: trendForValue(cur.revenue, previous.get(key)?.revenue ?? 0),
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

function buildLostProducts(
  dimRows: AnalyticsFactRow[],
  filters: AnalyticsFilter
): CustomerLostProductRow[] {
  const sales = salesRows(dimRows);
  const { from, to } = lostProductsPeriod(filters);
  const periodRows = applyDateFilters(sales, from, to);
  const periodProducts = new Set(periodRows.map(productKey));

  const beforeRows = applyDateFilters(
    sales,
    null,
    (() => {
      const start = parseIsoDate(from);
      if (!start) return null;
      const d = new Date(start);
      d.setDate(d.getDate() - 1);
      return toIsoDate(d);
    })()
  );

  const historical = new Map<
    string,
    {
      label: string;
      lastDate: string | null;
      revenue: number;
      quantity: number;
    }
  >();

  for (const row of beforeRows) {
    const key = productKey(row);
    if (periodProducts.has(key)) continue;
    let bucket = historical.get(key);
    if (!bucket) {
      bucket = {
        label: productLabel(row),
        lastDate: row.date,
        revenue: 0,
        quantity: 0,
      };
      historical.set(key, bucket);
    }
    bucket.revenue += row.amount ?? 0;
    bucket.quantity += row.quantity ?? 0;
    if (row.date && (!bucket.lastDate || row.date > bucket.lastDate)) {
      bucket.lastDate = row.date;
    }
  }

  return [...historical.entries()]
    .map(([key, h]) => ({
      key,
      product: h.label,
      lastPurchaseDate: h.lastDate,
      revenueLost: h.revenue,
      quantityPreviouslyBought: h.quantity,
    }))
    .sort((a, b) => b.revenueLost - a.revenueLost)
    .slice(0, 20);
}

function buildActivity(periodRows: AnalyticsFactRow[]): CustomerActivityRow[] {
  const byInvoice = new Map<
    string,
    { date: string; invoice: string; revenue: number; quantity: number }
  >();

  for (const row of salesRows(periodRows)) {
    const inv = row.invoiceNumber || "—";
    const date = row.date || "—";
    const key = `${date}|${inv}`;
    let bucket = byInvoice.get(key);
    if (!bucket) {
      bucket = { date, invoice: inv, revenue: 0, quantity: 0 };
      byInvoice.set(key, bucket);
    }
    bucket.revenue += row.amount ?? 0;
    bucket.quantity += row.quantity ?? 0;
  }

  return [...byInvoice.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 50);
}

function lostCollectionNames(
  dimRows: AnalyticsFactRow[],
  filters: AnalyticsFilter,
  periodCollections: Set<string>
): string[] {
  const sales = salesRows(dimRows);
  const { from } = lostProductsPeriod(filters);
  const beforeRows = applyDateFilters(
    sales,
    null,
    (() => {
      const start = parseIsoDate(from);
      if (!start) return null;
      const d = new Date(start);
      d.setDate(d.getDate() - 1);
      return toIsoDate(d);
    })()
  );
  const historicalCollections = new Set<string>();
  for (const row of beforeRows) {
    if (row.collection) historicalCollections.add(row.collection);
  }
  return [...historicalCollections].filter((c) => !periodCollections.has(c));
}

export async function loadCustomerIntelligence(
  customerName: string,
  uiFilters: ExecutiveDashboardFilters,
  options?: { skipCache?: boolean }
): Promise<CustomerIntelligenceBundle> {
  const live = await loadAnalyticsFacts({ skipCache: options?.skipCache });
  const usingDemoData = live.length === 0;
  const facts = usingDemoData ? buildExecutiveDemoFacts() : live;

  const lockedUi: ExecutiveDashboardFilters = {
    ...uiFilters,
    customers: [customerName],
  };
  const resolved = resolveExecutiveComparison(lockedUi);
  const filters = resolved.filters;
  const dimOnly: AnalyticsFilter = {
    ...filters,
    dateFrom: null,
    dateTo: null,
  };

  const dimRows = applyDimensionalFilters(facts, dimOnly);
  const periodRows = applyDateFilters(
    dimRows,
    filters.dateFrom ?? null,
    filters.dateTo ?? null
  );

  const prevFilters = previousPeriodFilters(filters);
  const previousRows = prevFilters
    ? applyDateFilters(
        dimRows,
        prevFilters.dateFrom ?? null,
        prevFilters.dateTo ?? null
      )
    : [];

  const overview = buildOverview(dimRows, periodRows, customerName, filters);
  const monthlyTrend = trendPoints(periodRows, "month");
  const weeklyTrend = trendPoints(periodRows, "week");
  const yearlyTrend = trendPoints(periodRows, "year");
  const yearComparison = buildYearComparison(dimRows);
  const topProducts = buildTopProducts(periodRows, previousRows);
  const collections = buildCollections(periodRows, previousRows);
  const lostProducts = buildLostProducts(dimRows, filters);
  const activity = buildActivity(periodRows);

  const periodMetrics = aggregateMetrics(periodRows, [...METRICS]);
  const previousMetrics = aggregateMetrics(previousRows, [...METRICS]);

  const periodCollectionSet = new Set(
    collections.map((c) => c.collection)
  );

  const insights = buildCustomerInsights({
    overview,
    monthlyTrend,
    yearComparison,
    topProducts,
    collections,
    periodRevenue: periodMetrics.netRevenue ?? 0,
    previousPeriodRevenue: previousMetrics.netRevenue ?? 0,
    periodTickets: periodMetrics.tickets ?? 0,
    previousPeriodTickets: previousMetrics.tickets ?? 0,
    periodMarginPercent: periodMetrics.marginPercent ?? 0,
    previousPeriodMarginPercent: previousMetrics.marginPercent ?? 0,
    lostCollectionNames: lostCollectionNames(
      dimRows,
      filters,
      periodCollectionSet
    ),
  });

  return {
    overview,
    purchaseTrend: {
      monthly: monthlyTrend,
      weekly: weeklyTrend,
      yearly: yearlyTrend,
    },
    yearComparison,
    topProducts,
    collections,
    lostProducts,
    activity,
    insights,
    usingDemoData,
    comparisonLabel: resolved.comparisonLabel,
    filterOptions: extractFilterOptions(facts),
  };
}

export { extractFilterOptions };
