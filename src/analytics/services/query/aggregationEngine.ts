/**
 * Aggregation engine (Sprint A5).
 */

import type { AnalyticsFactRow, AnalyticsMetricId } from "./queryTypes";
import {
  accumulateRow,
  createAccumulator,
  finalizeMetrics,
} from "./metricCalculator";

export function aggregateAll(
  rows: AnalyticsFactRow[],
  metrics: AnalyticsMetricId[]
): Record<string, number> {
  const acc = createAccumulator();
  for (let i = 0; i < rows.length; i++) accumulateRow(acc, rows[i]);
  return finalizeMetrics(acc, metrics);
}

/** Chunked aggregation to keep UI thread responsive on huge sets. */
export async function aggregateAllChunked(
  rows: AnalyticsFactRow[],
  metrics: AnalyticsMetricId[],
  chunkSize = 25000
): Promise<Record<string, number>> {
  const acc = createAccumulator();
  for (let i = 0; i < rows.length; i++) {
    accumulateRow(acc, rows[i]);
    if (i > 0 && i % chunkSize === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  return finalizeMetrics(acc, metrics);
}
