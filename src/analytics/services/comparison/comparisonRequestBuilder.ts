/**
 * Comparison request → AnalyticsQuery builder (Sprint A7).
 * Period / filter mapping only — no metric calculations.
 */

import type { ComparisonDimensionId } from "../../models/comparison/ComparisonDimension";
import { getComparisonDimension } from "../../models/comparison/ComparisonDimension";
import type { ComparisonFilter } from "../../models/comparison/ComparisonFilter";
import type { ComparisonMetricId } from "../../models/comparison/ComparisonMetric";
import { getComparisonMetric } from "../../models/comparison/ComparisonMetric";
import type { ComparisonPeriod } from "../../models/comparison/ComparisonPeriod";
import type { ComparisonRequest } from "../../models/comparison/ComparisonRequest";
import type {
  AnalyticsComparisonMode,
  AnalyticsFilter,
  AnalyticsGroupId,
  AnalyticsMetricId,
  AnalyticsQuery,
} from "../query/queryTypes";

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function range(from: Date, to: Date): Pick<AnalyticsFilter, "dateFrom" | "dateTo" | "datePreset"> {
  return { dateFrom: iso(from), dateTo: iso(to), datePreset: "custom" };
}

export function resolvePeriodToFilter(
  period: ComparisonPeriod,
  now = new Date()
): AnalyticsFilter {
  const today = iso(now);

  const startOfWeek = (d: Date) => {
    const x = new Date(d);
    const day = x.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    x.setDate(x.getDate() + diff);
    x.setHours(0, 0, 0, 0);
    return x;
  };

  switch (period.preset) {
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
      return range(startOfWeek(end), end);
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
    case "thisYear":
      return range(new Date(now.getFullYear(), 0, 1), now);
    case "lastYear": {
      const start = new Date(now.getFullYear() - 1, 0, 1);
      const end = new Date(now.getFullYear() - 1, 11, 31);
      return range(start, end);
    }
    case "custom":
      return {
        dateFrom: period.dateFrom || null,
        dateTo: period.dateTo || today,
        datePreset: "custom",
      };
    case "multipleMonths":
    case "groupedMonths": {
      if (period.months && period.months.length > 0) {
        const sorted = [...period.months].sort();
        const first = sorted[0];
        const last = sorted[sorted.length - 1];
        const [fy, fm] = first.split("-").map(Number);
        const [ly, lm] = last.split("-").map(Number);
        const from = new Date(fy, fm - 1, 1);
        const to = new Date(ly, lm, 0);
        return range(from, to);
      }
      return range(new Date(now.getFullYear(), now.getMonth(), 1), now);
    }
    case "groupedYears": {
      if (period.years && period.years.length > 0) {
        const sorted = [...period.years].sort((a, b) => a - b);
        const from = new Date(sorted[0], 0, 1);
        const to = new Date(sorted[sorted.length - 1], 11, 31);
        return range(from, to);
      }
      return range(new Date(now.getFullYear(), 0, 1), now);
    }
    default:
      return range(new Date(now.getFullYear(), now.getMonth(), 1), now);
  }
}

export function mergeEntityFilters(
  periodFilter: AnalyticsFilter,
  entity?: ComparisonFilter | null
): AnalyticsFilter {
  if (!entity) return periodFilter;
  return {
    ...periodFilter,
    customers: entity.customers?.length ? entity.customers : periodFilter.customers,
    customerCodes: entity.customerCodes?.length
      ? entity.customerCodes
      : periodFilter.customerCodes,
    products: entity.products?.length ? entity.products : periodFilter.products,
    productCodes: entity.productCodes?.length
      ? entity.productCodes
      : periodFilter.productCodes,
    suppliers: entity.suppliers?.length ? entity.suppliers : periodFilter.suppliers,
    brands: entity.brands?.length ? entity.brands : periodFilter.brands,
    collections: entity.collections?.length
      ? entity.collections
      : periodFilter.collections,
    salespersons: entity.salespersons?.length
      ? entity.salespersons
      : periodFilter.salespersons,
    warehouses: entity.warehouses?.length ? entity.warehouses : periodFilter.warehouses,
    customerCategories: entity.customerCategories?.length
      ? entity.customerCategories
      : periodFilter.customerCategories,
    productGroups: entity.productGroups?.length
      ? entity.productGroups
      : periodFilter.productGroups,
    searchText: entity.searchText ?? periodFilter.searchText,
  };
}

export function mapStudioMetrics(
  metrics: ComparisonMetricId[]
): AnalyticsMetricId[] {
  const set = new Set<AnalyticsMetricId>();
  for (const id of metrics) {
    const m = getComparisonMetric(id);
    if (m) set.add(m.engineMetric);
  }
  if (set.size === 0) {
    set.add("netRevenue");
    set.add("margin");
  }
  return Array.from(set);
}

export function mapStudioDimensions(
  dimensions: ComparisonDimensionId[]
): AnalyticsGroupId[] {
  const groups: AnalyticsGroupId[] = [];
  const seen = new Set<AnalyticsGroupId>();
  for (const id of dimensions) {
    const d = getComparisonDimension(id);
    if (d && !seen.has(d.engineGroup)) {
      seen.add(d.engineGroup);
      groups.push(d.engineGroup);
    }
  }
  return groups.length ? groups : ["month"];
}

function inferComparisonMode(req: ComparisonRequest): AnalyticsComparisonMode {
  if (req.mode !== "periodVsPeriod") return "customVsCustom";
  const a = req.periodA.preset;
  const b = req.periodB?.preset;
  if (a === "thisMonth" && b === "lastMonth") return "monthVsMonth";
  if (a === "thisYear" && b === "lastYear") return "yearVsYear";
  if (a === "thisWeek" && b === "lastWeek") return "weekVsWeek";
  if (a === "thisQuarter" && b === "lastQuarter") return "previousPeriod";
  return "customVsCustom";
}

/**
 * Builds the AnalyticsQuery sent to runAnalyticsQuery().
 */
export function buildAnalyticsQueryFromComparison(
  request: ComparisonRequest
): AnalyticsQuery {
  const periodA = resolvePeriodToFilter(request.periodA);
  const filtersA = mergeEntityFilters(periodA, request.filtersA);

  const periodB = request.periodB
    ? resolvePeriodToFilter(request.periodB)
    : null;
  const filtersB =
    request.mode === "periodVsPeriod" && periodB
      ? mergeEntityFilters(periodB, request.filtersB)
      : request.filtersB
        ? mergeEntityFilters(periodA, request.filtersB)
        : periodB
          ? mergeEntityFilters(periodB, request.filtersB)
          : undefined;

  const comparison = inferComparisonMode(request);

  return {
    id: request.id,
    metrics: mapStudioMetrics(request.metrics),
    groupBy: mapStudioDimensions(request.dimensions),
    filters: filtersA,
    comparison: filtersB ? comparison : "none",
    comparisonFilters: filtersB,
    limit: request.limit ?? 50,
  };
}
