/**
 * Group-by engine (Sprint A5).
 */

import type {
  AnalyticsFactRow,
  AnalyticsGroupId,
  AnalyticsMetricId,
  AnalyticsSeries,
  AnalyticsSeriesPoint,
} from "./queryTypes";
import {
  dayKey,
  fiscalYearKey,
  monthKey,
  parseIsoDate,
  quarterKey,
  weekKey,
  yearKey,
} from "./queryHelpers";
import {
  accumulateRow,
  createAccumulator,
  finalizeMetrics,
} from "./metricCalculator";

export function groupKeyForRow(
  row: AnalyticsFactRow,
  groupBy: AnalyticsGroupId,
  fiscalYearStartMonth = 7
): { key: string; label: string } {
  const d = row.date ? parseIsoDate(row.date) : null;
  switch (groupBy) {
    case "day":
      return {
        key: d ? dayKey(d) : "unknown",
        label: d ? dayKey(d) : "Unknown",
      };
    case "week":
      return {
        key: d ? weekKey(d) : "unknown",
        label: d ? weekKey(d) : "Unknown",
      };
    case "month":
      return {
        key: d ? monthKey(d) : "unknown",
        label: d ? monthKey(d) : "Unknown",
      };
    case "quarter":
      return {
        key: d ? quarterKey(d) : "unknown",
        label: d ? quarterKey(d) : "Unknown",
      };
    case "year":
      return {
        key: d ? yearKey(d) : "unknown",
        label: d ? yearKey(d) : "Unknown",
      };
    case "customer":
      return {
        key: row.customerCode || row.customerName || "unknown",
        label: row.customerName || row.customerCode || "Unknown",
      };
    case "supplier":
      return {
        key: row.supplierName || "unknown",
        label: row.supplierName || "Unknown",
      };
    case "product":
      return {
        key: row.productCode || row.productName || "unknown",
        label: row.productName || row.productCode || "Unknown",
      };
    case "brand":
      return { key: row.brand || "unknown", label: row.brand || "Unknown" };
    case "collection":
      return {
        key: row.collection || "unknown",
        label: row.collection || "Unknown",
      };
    case "salesperson":
      return {
        key: row.salesperson || "unknown",
        label: row.salesperson || "Unknown",
      };
    case "country":
      return {
        key: row.country || "unknown",
        label: row.country || "Unknown",
      };
    case "warehouse":
      return {
        key: row.warehouse || "unknown",
        label: row.warehouse || "Unknown",
      };
    case "category":
      return {
        key: row.category || row.customerCategory || "unknown",
        label: row.category || row.customerCategory || "Unknown",
      };
    case "customerType":
      return {
        key: row.customerType || "unknown",
        label: row.customerType || "Unknown",
      };
    default:
      return { key: "all", label: "All" };
  }
}

export function groupRows(
  rows: AnalyticsFactRow[],
  groupBy: AnalyticsGroupId[],
  metrics: AnalyticsMetricId[],
  fiscalYearStartMonth = 7,
  limit?: number
): {
  series: AnalyticsSeries[];
  labels: string[];
  tableRows: Record<string, string | number | null>[];
} {
  const primary = groupBy[0] ?? "month";
  const buckets = new Map<
    string,
    { label: string; acc: ReturnType<typeof createAccumulator> }
  >();

  for (const row of rows) {
    const { key, label } = groupKeyForRow(row, primary, fiscalYearStartMonth);
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { label, acc: createAccumulator() };
      buckets.set(key, bucket);
    }
    accumulateRow(bucket.acc, row);
  }

  let points: AnalyticsSeriesPoint[] = [...buckets.entries()].map(
    ([key, b]) => ({
      label: b.label,
      key,
      values: finalizeMetrics(b.acc, metrics),
    })
  );

  // Sort time-like groups ascending; others by netRevenue desc
  const timeGroups: AnalyticsGroupId[] = [
    "day",
    "week",
    "month",
    "quarter",
    "year",
  ];
  if (timeGroups.includes(primary)) {
    points.sort((a, b) => a.key.localeCompare(b.key));
  } else {
    points.sort(
      (a, b) => (b.values.netRevenue ?? 0) - (a.values.netRevenue ?? 0)
    );
  }

  if (limit && limit > 0) points = points.slice(0, limit);

  const labels = points.map((p) => p.label);
  const series: AnalyticsSeries[] = [
    {
      id: primary,
      name: primary,
      points,
    },
  ];

  const tableRows = points.map((p) => ({
    group: p.label,
    key: p.key,
    ...p.values,
  }));

  return { series, labels, tableRows };
}
