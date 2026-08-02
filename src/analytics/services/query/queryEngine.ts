/**
 * Universal Analytics Query Engine.
 * Thin orchestrator — all filtering & aggregation go through calculationEngine.
 *
 * Credit notes (R*) are always negative at fact load (creditNoteEngine).
 * Dashboards must never re-implement invoice prefix logic or metric formulas.
 */

import { getCachedQuery, setCachedQuery } from "./cacheManager";
import { calculateFromFacts } from "./calculationEngine";
import { buildAnalyticsQuery, queryCacheKey } from "./queryBuilder";
import { loadAnalyticsFacts } from "./queryExecutor";
import type { AnalyticsQuery, AnalyticsResult } from "./queryTypes";

export type RunQueryOptions = {
  /** Preloaded facts — skips Firestore when provided. */
  facts?: import("./queryTypes").AnalyticsFactRow[];
  /** Bypass cache. */
  skipCache?: boolean;
};

export { attachPreviousToSeries } from "./queryEngineSeries";

/**
 * Execute an Analytics query via the single calculation engine.
 * Filters applied once → KPIs / series / table from that dataset.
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

  const allFacts = options.facts ?? (await loadAnalyticsFacts());

  // Comparison only when explicit comparisonFilters are provided.
  // Do NOT invent a previousPeriod window that rewrites the current filter
  // (that caused overview KPIs to disagree with dimension charts).
  const comparing =
    query.comparison &&
    query.comparison !== "none" &&
    query.comparisonFilters &&
    (query.comparisonFilters.dateFrom || query.comparisonFilters.dateTo);

  const result = calculateFromFacts({
    facts: allFacts,
    filters: query.filters,
    comparisonFilters: comparing ? query.comparisonFilters : undefined,
    metrics: query.metrics,
    groupBy: query.groupBy,
    limit: query.limit,
    includeRawDataset: query.includeRawDataset,
  });

  // Preserve built query identity on the result.
  result.query = query;

  if (!options.facts) setCachedQuery(cacheKey, result);
  return result;
}

/** Convenience: net revenue for a filter set. */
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
