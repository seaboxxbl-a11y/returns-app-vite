/**
 * Analytics Calculation Engine — single source of truth (Power BI model).
 *
 * Flow (mandatory for every visual):
 *   Raw facts
 *     → Apply ALL dimensional filters once
 *     → Partition by period dates (current / optional previous)
 *     → Aggregate KPIs from that filtered dataset
 *     → Group charts / tables from the SAME filtered dataset
 *     → Derive comparison from the SAME aggregation pipeline
 *
 * No widget may filter or aggregate independently.
 */

import { aggregateAll } from "./aggregationEngine";
import {
  applyDateFilters,
  applyDimensionalFilters,
} from "./filterEngine";
import { groupRows } from "./groupEngine";
import { buildKpis } from "./kpiCalculator";
import { attachPreviousToSeries } from "./queryEngineSeries";
import { growthPercent } from "./queryHelpers";
import type {
  AnalyticsFactRow,
  AnalyticsFilter,
  AnalyticsGroupId,
  AnalyticsMetricId,
  AnalyticsQuery,
  AnalyticsResult,
  AnalyticsSeries,
} from "./queryTypes";

export type PeriodPartition = {
  /** Dimension-filtered facts (all periods). */
  dimensionFiltered: AnalyticsFactRow[];
  /** Period A (current) — the primary filtered transaction dataset. */
  current: AnalyticsFactRow[];
  /** Period B (comparison) — same dims, different dates. Empty if not comparing. */
  previous: AnalyticsFactRow[];
  currentDateFrom: string | null;
  currentDateTo: string | null;
  previousDateFrom: string | null;
  previousDateTo: string | null;
  comparing: boolean;
};

export type CalculationRequest = {
  facts: AnalyticsFactRow[];
  /** Full filters for period A (dims + dates). */
  filters?: AnalyticsFilter;
  /**
   * When set with dateFrom/dateTo, enables comparison period B.
   * Dimensional filters are always taken from `filters` (applied once).
   */
  comparisonFilters?: AnalyticsFilter;
  metrics: AnalyticsMetricId[];
  groupBy?: AnalyticsGroupId[];
  limit?: number;
  /** Include raw filtered rows on the result (validation / export). */
  includeRawDataset?: boolean;
};

export type ValidationSnapshot = {
  filteredTransactionCount: number;
  revenue: number;
  creditNotes: number;
  netRevenue: number;
  margin: number;
  marginPercent: number;
  quantity: number;
  tickets: number;
  clients: number;
  averageTicket: number;
};

const CORE_METRICS: AnalyticsMetricId[] = [
  "grossRevenue",
  "creditNotes",
  "netRevenue",
  "margin",
  "marginPercent",
  "quantity",
  "tickets",
  "clients",
  "averageTicket",
  "invoices",
];

/**
 * Step 1–2: apply dimensions once, then date-partition into current / previous.
 * This is the ONLY place filters are applied for a calculation pass.
 */
export function partitionFilteredTransactions(
  facts: AnalyticsFactRow[],
  filters?: AnalyticsFilter,
  comparisonFilters?: AnalyticsFilter
): PeriodPartition {
  const dimensionFiltered = applyDimensionalFilters(facts, filters);

  const currentDateFrom = filters?.dateFrom ?? null;
  const currentDateTo = filters?.dateTo ?? null;
  const current = applyDateFilters(
    dimensionFiltered,
    currentDateFrom,
    currentDateTo
  );

  const comparing = Boolean(
    comparisonFilters &&
      (comparisonFilters.dateFrom || comparisonFilters.dateTo)
  );

  const previousDateFrom = comparing
    ? (comparisonFilters?.dateFrom ?? null)
    : null;
  const previousDateTo = comparing
    ? (comparisonFilters?.dateTo ?? null)
    : null;

  const previous = comparing
    ? applyDateFilters(
        dimensionFiltered,
        previousDateFrom,
        previousDateTo
      )
    : [];

  return {
    dimensionFiltered,
    current,
    previous,
    currentDateFrom,
    currentDateTo,
    previousDateFrom,
    previousDateTo,
    comparing,
  };
}

/** Build validation totals from an already-filtered dataset. */
export function buildValidationSnapshot(
  filteredRows: AnalyticsFactRow[]
): ValidationSnapshot {
  const totals = aggregateAll(filteredRows, CORE_METRICS);
  return {
    filteredTransactionCount: filteredRows.length,
    revenue: totals.grossRevenue ?? 0,
    creditNotes: totals.creditNotes ?? 0,
    netRevenue: totals.netRevenue ?? 0,
    margin: totals.margin ?? 0,
    marginPercent: totals.marginPercent ?? 0,
    quantity: totals.quantity ?? 0,
    tickets: totals.tickets ?? 0,
    clients: totals.clients ?? 0,
    averageTicket: totals.averageTicket ?? 0,
  };
}

function buildGrowth(
  current: Record<string, number>,
  previous: Record<string, number> | undefined,
  metrics: AnalyticsMetricId[]
): Record<string, number | null> {
  if (!previous) return {};
  const growth: Record<string, number | null> = {};
  for (const m of metrics) {
    growth[m] = growthPercent(current[m] ?? 0, previous[m] ?? 0);
  }
  return growth;
}

function shouldAlignMonthOfYear(
  filters?: AnalyticsFilter,
  comparisonFilters?: AnalyticsFilter
): boolean {
  const a = filters?.dateFrom;
  const b = comparisonFilters?.dateFrom;
  if (!a || !b) return false;
  return a.slice(0, 4) !== b.slice(0, 4);
}

function toAnalyticsResult(
  query: AnalyticsQuery,
  partition: PeriodPartition,
  metrics: AnalyticsMetricId[],
  groupBy: AnalyticsGroupId[],
  limit: number | undefined,
  started: number
): AnalyticsResult {
  const fiscal = query.filters?.fiscalYearStartMonth ?? 7;

  // ALL aggregates from the same filtered current dataset.
  const totals = aggregateAll(partition.current, metrics);
  const previousTotals = partition.comparing
    ? aggregateAll(partition.previous, metrics)
    : undefined;
  const growth = buildGrowth(totals, previousTotals, metrics);
  const kpis = buildKpis(metrics, totals, previousTotals);

  const grouped = groupRows(
    partition.current,
    groupBy,
    metrics,
    fiscal,
    limit
  );

  let series: AnalyticsSeries[] = grouped.series;
  if (partition.comparing) {
    const groupedPrev = groupRows(
      partition.previous,
      groupBy,
      metrics,
      fiscal,
      limit
    );
    series = attachPreviousToSeries(
      grouped.series,
      groupedPrev.series,
      shouldAlignMonthOfYear(query.filters, query.comparisonFilters)
        ? "monthOfYear"
        : "key"
    );
  }

  const labels = series[0]?.points.map((p) => p.label) ?? grouped.labels;
  const primaryMetric = metrics.includes("netRevenue")
    ? "netRevenue"
    : metrics[0];

  const chartReady = {
    categories: labels,
    series: metrics.map((m) => ({
      name: m,
      data: series[0]?.points.map((p) => p.values[m] ?? 0) ?? [],
    })),
  };
  if (primaryMetric) {
    chartReady.series.sort((a, b) =>
      a.name === primaryMetric ? -1 : b.name === primaryMetric ? 1 : 0
    );
  }

  return {
    query,
    dataset: query.includeRawDataset ? partition.current : [],
    summary: {
      totals,
      previousTotals,
      growthPercent: growth,
      rowCount: partition.dimensionFiltered.length,
      filteredRowCount: partition.current.length,
      groupCount: series[0]?.points.length ?? 0,
    },
    kpis,
    totals,
    labels,
    series,
    comparisonValues: previousTotals ?? {},
    growthPercent: growth,
    negativeValues: { creditNotes: totals.creditNotes ?? 0 },
    chartReady,
    tableReady: {
      columns: ["group", ...metrics],
      rows: (series[0]?.points ?? []).map((p) => ({
        group: p.label,
        key: p.key,
        ...p.values,
      })),
    },
    meta: {
      durationMs: Math.round(performance.now() - started),
      cacheHit: false,
      creditNotesApplied: true,
      generatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Run one calculation pass: filter once → KPIs + one grouped series.
 * Used by the generic query engine and by the dashboard cube builder.
 */
export function calculateFromFacts(
  request: CalculationRequest
): AnalyticsResult {
  const started = performance.now();
  const partition = partitionFilteredTransactions(
    request.facts,
    request.filters,
    request.comparisonFilters
  );

  const groupBy: AnalyticsGroupId[] =
    request.groupBy && request.groupBy.length ? request.groupBy : ["month"];

  const query: AnalyticsQuery = {
    metrics: request.metrics,
    groupBy,
    filters: request.filters,
    comparison: request.comparisonFilters ? "customVsCustom" : "none",
    comparisonFilters: request.comparisonFilters,
    limit: request.limit,
    includeRawDataset: request.includeRawDataset,
  };

  return toAnalyticsResult(
    query,
    partition,
    request.metrics,
    groupBy,
    request.limit,
    started
  );
}

export type DashboardCubeRequest = {
  facts: AnalyticsFactRow[];
  filters?: AnalyticsFilter;
  comparisonFilters?: AnalyticsFilter;
  overviewMetrics: AnalyticsMetricId[];
  groupedMetrics: AnalyticsMetricId[];
  comparing: boolean;
};

export type DashboardCube = {
  /** The single filtered transaction dataset (period A). */
  filteredTransactions: AnalyticsFactRow[];
  /** Period B rows when comparing. */
  comparisonTransactions: AnalyticsFactRow[];
  overview: AnalyticsResult;
  byCustomer: AnalyticsResult;
  bySupplier: AnalyticsResult;
  byProduct: AnalyticsResult;
  byCollection: AnalyticsResult;
  byCustomerType: AnalyticsResult;
  bySalesperson: AnalyticsResult;
  validation: ValidationSnapshot;
};

/**
 * Executive / multi-visual cube: ONE partition, many projections.
 * KPIs, every chart, and the summary table all read the same filtered rows.
 */
export function buildDashboardCube(
  request: DashboardCubeRequest
): DashboardCube {
  const started = performance.now();
  const cmpFilters = request.comparing
    ? request.comparisonFilters
    : undefined;

  const partition = partitionFilteredTransactions(
    request.facts,
    request.filters,
    cmpFilters
  );

  const fiscal = request.filters?.fiscalYearStartMonth ?? 7;
  const align = shouldAlignMonthOfYear(request.filters, cmpFilters)
    ? ("monthOfYear" as const)
    : ("key" as const);

  const totals = aggregateAll(partition.current, request.overviewMetrics);
  const previousTotals = partition.comparing
    ? aggregateAll(partition.previous, request.overviewMetrics)
    : undefined;

  const makeGrouped = (
    groupBy: AnalyticsGroupId[],
    metrics: AnalyticsMetricId[],
    limit?: number
  ): AnalyticsResult => {
    const query: AnalyticsQuery = {
      metrics,
      groupBy,
      filters: request.filters,
      comparison: partition.comparing ? "customVsCustom" : "none",
      comparisonFilters: cmpFilters,
      limit,
    };
    // Reuse the SAME partition — never re-filter.
    return toAnalyticsResult(
      query,
      partition,
      metrics,
      groupBy,
      limit,
      started
    );
  };

  // Overview: month series from the same filtered set.
  const overviewGrouped = groupRows(
    partition.current,
    ["month"],
    request.overviewMetrics,
    fiscal,
    24
  );
  let overviewSeries = overviewGrouped.series;
  if (partition.comparing) {
    const prevGrouped = groupRows(
      partition.previous,
      ["month"],
      request.overviewMetrics,
      fiscal,
      24
    );
    overviewSeries = attachPreviousToSeries(
      overviewGrouped.series,
      prevGrouped.series,
      align
    );
  }

  const growth = buildGrowth(
    totals,
    previousTotals,
    request.overviewMetrics
  );
  const overviewQuery: AnalyticsQuery = {
    metrics: request.overviewMetrics,
    groupBy: ["month"],
    filters: request.filters,
    comparison: partition.comparing ? "customVsCustom" : "none",
    comparisonFilters: cmpFilters,
    limit: 24,
    includeRawDataset: true,
  };

  const overview: AnalyticsResult = {
    query: overviewQuery,
    dataset: partition.current,
    summary: {
      totals,
      previousTotals,
      growthPercent: growth,
      rowCount: partition.dimensionFiltered.length,
      filteredRowCount: partition.current.length,
      groupCount: overviewSeries[0]?.points.length ?? 0,
    },
    kpis: buildKpis(request.overviewMetrics, totals, previousTotals),
    totals,
    labels: overviewSeries[0]?.points.map((p) => p.label) ?? [],
    series: overviewSeries,
    comparisonValues: previousTotals ?? {},
    growthPercent: growth,
    negativeValues: { creditNotes: totals.creditNotes ?? 0 },
    chartReady: {
      categories: overviewSeries[0]?.points.map((p) => p.label) ?? [],
      series: request.overviewMetrics.map((m) => ({
        name: m,
        data: overviewSeries[0]?.points.map((p) => p.values[m] ?? 0) ?? [],
      })),
    },
    tableReady: {
      columns: ["group", ...request.overviewMetrics],
      rows: (overviewSeries[0]?.points ?? []).map((p) => ({
        group: p.label,
        key: p.key,
        ...p.values,
      })),
    },
    meta: {
      durationMs: Math.round(performance.now() - started),
      cacheHit: false,
      creditNotesApplied: true,
      generatedAt: new Date().toISOString(),
    },
  };

  return {
    filteredTransactions: partition.current,
    comparisonTransactions: partition.previous,
    overview,
    byCustomer: makeGrouped(["customer"], request.groupedMetrics, 100),
    bySupplier: makeGrouped(["supplier"], request.groupedMetrics, 100),
    byProduct: makeGrouped(["product"], request.groupedMetrics, 100),
    byCollection: makeGrouped(["collection"], request.groupedMetrics, 100),
    byCustomerType: makeGrouped(
      ["customerType"],
      request.groupedMetrics,
      100
    ),
    bySalesperson: makeGrouped(
      ["salesperson"],
      request.groupedMetrics,
      100
    ),
    validation: buildValidationSnapshot(partition.current),
  };
}
