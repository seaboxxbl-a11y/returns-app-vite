/**
 * Universal Analytics Query Engine (Sprint A5).
 * Single source of truth for future dashboards / KPIs / charts.
 *
 * Credit notes (R*) are always negative. Sales (V*) are positive.
 * Dashboards must never re-implement invoice prefix logic.
 */

import { aggregateAll } from "./aggregationEngine";
import { getCachedQuery, setCachedQuery } from "./cacheManager";
import {
  buildComparisonWindows,
  runComparison,
} from "./comparisonEngine";
import { applyFilters } from "./filterEngine";
import { groupRows } from "./groupEngine";
import { buildKpis } from "./kpiCalculator";
import { buildAnalyticsQuery, queryCacheKey } from "./queryBuilder";
import { loadAnalyticsFacts } from "./queryExecutor";
import type {
  AnalyticsFactRow,
  AnalyticsGroupId,
  AnalyticsQuery,
  AnalyticsResult,
} from "./queryTypes";

export type RunQueryOptions = {
  /** Preloaded facts — skips Firestore when provided. */
  facts?: AnalyticsFactRow[];
  /** Bypass cache. */
  skipCache?: boolean;
};

/**
 * Execute an Analytics query.
 * Returns chart-ready + table-ready structures with signed metrics.
 */
export async function runAnalyticsQuery(
  partial: Partial<AnalyticsQuery>,
  options: RunQueryOptions = {}
): Promise<AnalyticsResult> {
  const query = buildAnalyticsQuery(partial);
  const cacheKey = queryCacheKey(query);

  if (!options.skipCache && !options.facts) {
    const hit = getCachedQuery(cacheKey);
    if (hit) return hit;
  }

  const started = performance.now();
  const allFacts = options.facts ?? (await loadAnalyticsFacts());

  const comparison = runComparison(
    allFacts,
    query.metrics,
    query.comparison,
    query.filters,
    query.comparisonFilters
  );

  // Current period rows: when comparing, use comparison window; else base filters
  let currentRows: AnalyticsFactRow[];
  if (comparison && query.comparison && query.comparison !== "none") {
    const window = buildComparisonWindows(query.comparison, query.filters);
    currentRows = window
      ? applyFilters(allFacts, window.current)
      : applyFilters(allFacts, query.filters);
  } else {
    currentRows = applyFilters(allFacts, query.filters);
  }

  const effectiveTotals = comparison?.currentTotals ?? aggregateAll(currentRows, query.metrics);
  const previousTotals = comparison?.previousTotals;
  const growth = comparison?.growth ?? {};

  const groupBy: AnalyticsGroupId[] =
    query.groupBy && query.groupBy.length ? query.groupBy : ["month"];

  const groupedFinal = groupRows(
    currentRows,
    groupBy,
    query.metrics,
    query.filters?.fiscalYearStartMonth ?? 7,
    query.limit
  );

  const kpis = buildKpis(query.metrics, effectiveTotals, previousTotals);

  const negativeValues: Record<string, number> = {
    creditNotes: effectiveTotals.creditNotes ?? 0,
  };

  const primaryMetric = query.metrics.includes("netRevenue")
    ? "netRevenue"
    : query.metrics[0];

  const chartReady = {
    categories: groupedFinal.labels,
    series: query.metrics.map((m) => ({
      name: m,
      data: groupedFinal.series[0]?.points.map((p) => p.values[m] ?? 0) ?? [],
    })),
  };

  if (primaryMetric) {
    chartReady.series.sort((a, b) =>
      a.name === primaryMetric ? -1 : b.name === primaryMetric ? 1 : 0
    );
  }

  const result: AnalyticsResult = {
    query,
    dataset: query.includeRawDataset ? currentRows : [],
    summary: {
      totals: effectiveTotals,
      previousTotals,
      growthPercent: growth,
      rowCount: allFacts.length,
      filteredRowCount: currentRows.length,
      groupCount: groupedFinal.labels.length,
    },
    kpis,
    totals: effectiveTotals,
    labels: groupedFinal.labels,
    series: groupedFinal.series,
    comparisonValues: previousTotals ?? {},
    growthPercent: growth,
    negativeValues,
    chartReady,
    tableReady: {
      columns: ["group", ...query.metrics],
      rows: groupedFinal.tableRows,
    },
    meta: {
      durationMs: Math.round(performance.now() - started),
      cacheHit: false,
      creditNotesApplied: true,
      generatedAt: new Date().toISOString(),
    },
  };

  if (!options.facts) setCachedQuery(cacheKey, result);
  return result;
}

/** Convenience: net revenue for a filter set (signed). */
export async function queryNetRevenue(
  filters?: AnalyticsQuery["filters"]
): Promise<number> {
  const result = await runAnalyticsQuery({
    metrics: ["netRevenue", "grossRevenue", "creditNotes"],
    filters,
    comparison: "none",
    groupBy: ["month"],
  });
  return result.totals.netRevenue ?? 0;
}
