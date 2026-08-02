/**
 * Comparison engine (Sprint A5).
 */

import type {
  AnalyticsComparisonMode,
  AnalyticsFactRow,
  AnalyticsFilter,
  AnalyticsMetricId,
} from "./queryTypes";
import { applyFilters } from "./filterEngine";
import {
  addMonths,
  growthPercent,
  resolveDateBounds,
  startOfMonth,
  startOfWeek,
  startOfYear,
  toIsoDate,
} from "./queryHelpers";
import { aggregateAll } from "./aggregationEngine";

export type ComparisonWindow = {
  current: AnalyticsFilter;
  previous: AnalyticsFilter;
  label: string;
};

export function buildComparisonWindows(
  mode: AnalyticsComparisonMode | undefined,
  baseFilters: AnalyticsFilter | undefined,
  now = new Date()
): ComparisonWindow | null {
  if (!mode || mode === "none") return null;

  const bounds = resolveDateBounds(baseFilters, now);
  const fiscalStart = (baseFilters?.fiscalYearStartMonth ?? 7) - 1;

  const withRange = (
    from: string,
    to: string,
    prevFrom: string,
    prevTo: string,
    label: string
  ): ComparisonWindow => ({
    current: { ...baseFilters, dateFrom: from, dateTo: to, datePreset: "custom" },
    previous: {
      ...baseFilters,
      dateFrom: prevFrom,
      dateTo: prevTo,
      datePreset: "custom",
    },
    label,
  });

  switch (mode) {
    case "monthVsMonth": {
      const curStart = startOfMonth(now);
      const prevStart = startOfMonth(addMonths(now, -1));
      const prevEnd = new Date(curStart.getFullYear(), curStart.getMonth(), 0);
      return withRange(
        toIsoDate(curStart),
        toIsoDate(now),
        toIsoDate(prevStart),
        toIsoDate(prevEnd),
        "Month vs Month"
      );
    }
    case "weekVsWeek": {
      const curStart = startOfWeek(now);
      const prevStart = new Date(curStart);
      prevStart.setDate(prevStart.getDate() - 7);
      const prevEnd = new Date(curStart);
      prevEnd.setDate(prevEnd.getDate() - 1);
      return withRange(
        toIsoDate(curStart),
        toIsoDate(now),
        toIsoDate(prevStart),
        toIsoDate(prevEnd),
        "Week vs Week"
      );
    }
    case "yearVsYear": {
      const curStart = startOfYear(now);
      const prevStart = startOfYear(new Date(now.getFullYear() - 1, 0, 1));
      const prevEnd = new Date(
        now.getFullYear() - 1,
        now.getMonth(),
        now.getDate()
      );
      return withRange(
        toIsoDate(curStart),
        toIsoDate(now),
        toIsoDate(prevStart),
        toIsoDate(prevEnd),
        "Year vs Year"
      );
    }
    case "fiscalYearVsFiscalYear": {
      const m = now.getMonth();
      const fyStartYear =
        m >= fiscalStart ? now.getFullYear() : now.getFullYear() - 1;
      const curStart = new Date(fyStartYear, fiscalStart, 1);
      const prevStart = new Date(fyStartYear - 1, fiscalStart, 1);
      const prevEnd = new Date(fyStartYear, fiscalStart, 0);
      return withRange(
        toIsoDate(curStart),
        toIsoDate(now),
        toIsoDate(prevStart),
        toIsoDate(prevEnd),
        "Fiscal Year vs Fiscal Year"
      );
    }
    case "rolling3Months":
    case "rolling6Months":
    case "rolling12Months": {
      const months =
        mode === "rolling3Months" ? 3 : mode === "rolling6Months" ? 6 : 12;
      const curStart = addMonths(now, -(months - 1));
      curStart.setDate(1);
      const prevEnd = new Date(curStart);
      prevEnd.setDate(0);
      const prevStart = addMonths(prevEnd, -(months - 1));
      prevStart.setDate(1);
      return withRange(
        toIsoDate(curStart),
        toIsoDate(now),
        toIsoDate(prevStart),
        toIsoDate(prevEnd),
        mode
      );
    }
    case "previousPeriod":
    case "customVsCustom": {
      const from = bounds.from || toIsoDate(startOfMonth(now));
      const to = bounds.to || toIsoDate(now);
      const fromD = new Date(from);
      const toD = new Date(to);
      const days =
        Math.max(1, Math.round((toD.getTime() - fromD.getTime()) / 86400000)) +
        1;
      const prevTo = new Date(fromD);
      prevTo.setDate(prevTo.getDate() - 1);
      const prevFrom = new Date(prevTo);
      prevFrom.setDate(prevFrom.getDate() - (days - 1));
      return withRange(
        from,
        to,
        toIsoDate(prevFrom),
        toIsoDate(prevTo),
        "Previous Period"
      );
    }
    default:
      return null;
  }
}

export function runComparison(
  allRows: AnalyticsFactRow[],
  metrics: AnalyticsMetricId[],
  mode: AnalyticsComparisonMode | undefined,
  baseFilters: AnalyticsFilter | undefined,
  comparisonFilters?: AnalyticsFilter
): {
  currentTotals: Record<string, number>;
  previousTotals: Record<string, number>;
  growth: Record<string, number | null>;
  label: string;
} | null {
  const window =
    comparisonFilters &&
    (comparisonFilters.dateFrom || comparisonFilters.dateTo)
      ? {
          current: { ...baseFilters },
          // Inherit dimensional filters from base; date bounds from B.
          previous: { ...baseFilters, ...comparisonFilters },
          label: "Custom comparison",
        }
      : buildComparisonWindows(mode, baseFilters);

  if (!window) return null;

  const currentRows = applyFilters(allRows, window.current);
  const previousRows = applyFilters(allRows, window.previous);
  const currentTotals = aggregateAll(currentRows, metrics);
  const previousTotals = aggregateAll(previousRows, metrics);
  const growth: Record<string, number | null> = {};
  for (const m of metrics) {
    growth[m] = growthPercent(currentTotals[m] ?? 0, previousTotals[m] ?? 0);
  }
  growth.netRevenue = growthPercent(
    currentTotals.netRevenue ?? 0,
    previousTotals.netRevenue ?? 0
  );
  return {
    currentTotals,
    previousTotals,
    growth,
    label: window.label,
  };
}
