/**
 * Comparison Studio request model (Sprint A7).
 * Built in the UI; executed only via comparison services → runAnalyticsQuery().
 */

import type { ComparisonDimensionId } from "./ComparisonDimension";
import type { ComparisonFilter } from "./ComparisonFilter";
import type { ComparisonMetricId } from "./ComparisonMetric";
import type { ComparisonPeriod } from "./ComparisonPeriod";

export type ComparisonModeKind =
  | "periodVsPeriod"
  | "entityVsEntity"
  | "selectionVsSelection";

export type ComparisonRequest = {
  id?: string;
  name?: string;
  mode: ComparisonModeKind;
  /** Primary period (Side A). */
  periodA: ComparisonPeriod;
  /** Comparison period (Side B). Optional when comparing entities in same period. */
  periodB?: ComparisonPeriod | null;
  metrics: ComparisonMetricId[];
  /** One or more dimensions — Customer AND Supplier AND Product allowed. */
  dimensions: ComparisonDimensionId[];
  /** Filters for Side A. */
  filtersA: ComparisonFilter;
  /** Filters for Side B (entity / selection comparisons). */
  filtersB?: ComparisonFilter | null;
  limit?: number;
  createdAt?: string;
  updatedAt?: string;
};

export function createEmptyComparisonRequest(): ComparisonRequest {
  return {
    mode: "periodVsPeriod",
    periodA: { preset: "thisMonth", label: "This Month" },
    periodB: { preset: "lastMonth", label: "Last Month" },
    metrics: ["revenue", "margin", "marginPercent"],
    dimensions: ["month"],
    filtersA: {},
    filtersB: {},
    limit: 50,
  };
}
