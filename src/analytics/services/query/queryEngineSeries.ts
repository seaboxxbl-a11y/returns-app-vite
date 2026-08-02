/**
 * Series comparison helpers — attach previous-period values onto points.
 * Display wiring only; does not recalculate metrics.
 */

import { growthPercent } from "./queryHelpers";
import type { AnalyticsSeries, AnalyticsSeriesPoint } from "./queryTypes";

function monthOfYearAlignKey(key: string): string {
  const ym = key.match(/^(\d{4})-(\d{2})$/);
  if (ym) return ym[2];
  return key;
}

export function attachPreviousToSeries(
  current: AnalyticsSeries[],
  previous: AnalyticsSeries[] | undefined,
  align: "key" | "monthOfYear" = "key"
): AnalyticsSeries[] {
  if (!previous?.[0]?.points.length) return current;
  const prevSeries = previous[0];
  const alignKey = (key: string) =>
    align === "monthOfYear" ? monthOfYearAlignKey(key) : key;

  const prevMap = new Map<string, AnalyticsSeriesPoint>();
  for (const p of prevSeries.points) {
    prevMap.set(alignKey(p.key), p);
  }

  const timeLike = current[0]?.id;
  const isTime =
    timeLike === "day" ||
    timeLike === "week" ||
    timeLike === "month" ||
    timeLike === "quarter" ||
    timeLike === "year";

  if (isTime && align === "monthOfYear") {
    const keys = new Set<string>();
    for (const p of current[0]?.points ?? []) keys.add(alignKey(p.key));
    for (const p of prevSeries.points) keys.add(alignKey(p.key));
    const ordered = [...keys].sort();
    const curMap = new Map(
      (current[0]?.points ?? []).map((p) => [alignKey(p.key), p])
    );
    const points: AnalyticsSeriesPoint[] = ordered.map((k) => {
      const cur = curMap.get(k);
      const prev = prevMap.get(k);
      const values = cur?.values ?? {};
      const previousValues = prev?.values;
      const growth: Record<string, number | null> = {};
      if (previousValues) {
        for (const metric of Object.keys({ ...values, ...previousValues })) {
          growth[metric] = growthPercent(
            values[metric] ?? 0,
            previousValues[metric] ?? 0
          );
        }
      }
      return {
        key: k,
        label: cur?.label ?? prev?.label ?? k,
        values: {
          netRevenue: 0,
          margin: 0,
          quantity: 0,
          ...values,
        },
        previousValues,
        growthPercent: previousValues ? growth : undefined,
      };
    });
    return [
      {
        id: current[0]?.id ?? "month",
        name: current[0]?.name ?? "month",
        points,
      },
    ];
  }

  return current.map((s) => ({
    ...s,
    points: s.points.map((p) => {
      const prev = prevMap.get(alignKey(p.key));
      if (!prev) return p;
      const growth: Record<string, number | null> = {};
      for (const metric of Object.keys({ ...p.values, ...prev.values })) {
        growth[metric] = growthPercent(
          p.values[metric] ?? 0,
          prev.values[metric] ?? 0
        );
      }
      return {
        ...p,
        previousValues: prev.values,
        growthPercent: growth,
      };
    }),
  }));
}
