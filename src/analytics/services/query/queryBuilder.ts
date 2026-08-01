/**
 * Query builder — normalise / validate AnalyticsQuery (Sprint A5).
 */

import type {
  AnalyticsMetricId,
  AnalyticsQuery,
} from "./queryTypes";
import { stableHash } from "./queryHelpers";

const DEFAULT_METRICS: AnalyticsMetricId[] = [
  "grossRevenue",
  "creditNotes",
  "netRevenue",
  "margin",
  "marginPercent",
  "quantity",
  "tickets",
  "averageTicket",
  "clients",
  "invoices",
];

export function buildAnalyticsQuery(
  partial: Partial<AnalyticsQuery> & { metrics?: AnalyticsMetricId[] }
): AnalyticsQuery {
  const metrics =
    partial.metrics && partial.metrics.length
      ? [...new Set(partial.metrics)]
      : DEFAULT_METRICS;

  return {
    id: partial.id,
    metrics,
    groupBy: partial.groupBy?.length ? partial.groupBy : ["month"],
    filters: partial.filters ?? {},
    comparison: partial.comparison ?? "none",
    comparisonFilters: partial.comparisonFilters,
    limit: partial.limit ?? 100,
    includeRawDataset: partial.includeRawDataset ?? false,
  };
}

export function queryCacheKey(query: AnalyticsQuery): string {
  return stableHash({
    metrics: query.metrics,
    groupBy: query.groupBy,
    filters: query.filters,
    comparison: query.comparison,
    comparisonFilters: query.comparisonFilters,
    limit: query.limit,
  });
}
