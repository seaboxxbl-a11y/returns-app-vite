/**
 * Report run result + export-ready model (Sprint A8).
 * Holds Query Engine output only — no recalculation.
 */

import type { AnalyticsResult } from "../../services/query/queryTypes";
import type { ReportDefinition } from "./ReportDefinition";

export type ReportValidationIssue = {
  field: string;
  message: string;
};

export type ReportValidationResult = {
  ok: boolean;
  issues: ReportValidationIssue[];
};

export type ReportResultMeta = {
  title: string;
  periodLabel: string;
  appliedFilters: string[];
  generatedAt: string;
  generatedBy: string;
  usingDemoData: boolean;
  reportType: string;
};

export type ReportResult = {
  definition: ReportDefinition;
  engineResult: AnalyticsResult;
  meta: ReportResultMeta;
};

/**
 * Export-ready payload for future Excel / PDF / CSV / Print engines.
 * Contains already-computed Query Engine values only.
 */
export type ReportExportModel = {
  version: 1;
  formatTargets: Array<"excel" | "pdf" | "csv" | "print">;
  meta: ReportResultMeta;
  definition: ReportDefinition;
  kpis: AnalyticsResult["kpis"];
  columns: string[];
  rows: Record<string, string | number | null>[];
  totals: Record<string, number>;
  chartReady: AnalyticsResult["chartReady"];
  engineMeta: AnalyticsResult["meta"];
};
