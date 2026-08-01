/**
 * Export preparation — architecture only (Sprint A8).
 * No PDF / Excel generation. Packages Query Engine results as-is.
 */

import type { ReportResult, ReportExportModel } from "../../models/reports/ReportResult";

/**
 * Prepare an export-ready model from a completed report run.
 * Future export engines must consume this object without recalculating metrics.
 */
export function prepareReportExport(result: ReportResult): ReportExportModel {
  const { engineResult, meta, definition } = result;
  return {
    version: 1,
    formatTargets: ["excel", "pdf", "csv", "print"],
    meta: { ...meta },
    definition: JSON.parse(JSON.stringify(definition)),
    kpis: engineResult.kpis,
    columns: engineResult.tableReady.columns,
    rows: engineResult.tableReady.rows,
    totals: { ...engineResult.totals },
    chartReady: engineResult.chartReady,
    engineMeta: { ...engineResult.meta },
  };
}

/** Placeholder stubs for future Sprint export engines. */
export function prepareExcelExport(result: ReportResult): ReportExportModel {
  return prepareReportExport(result);
}

export function preparePdfExport(result: ReportResult): ReportExportModel {
  return prepareReportExport(result);
}

export function prepareCsvExport(result: ReportResult): ReportExportModel {
  return prepareReportExport(result);
}

export function preparePrintExport(result: ReportResult): ReportExportModel {
  return prepareReportExport(result);
}
