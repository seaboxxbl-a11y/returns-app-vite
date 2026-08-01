/**
 * Report validation (Sprint A8).
 */

import type { ReportDefinition } from "../../models/reports/ReportDefinition";
import type { ReportValidationResult } from "../../models/reports/ReportResult";

function isIsoDate(value: string | null | undefined): boolean {
  if (!value) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00`);
  return !Number.isNaN(d.getTime());
}

export function validateReportDefinition(
  definition: ReportDefinition | null | undefined
): ReportValidationResult {
  const issues: ReportValidationResult["issues"] = [];

  if (!definition) {
    return { ok: false, issues: [{ field: "definition", message: "Report is empty." }] };
  }

  if (!definition.name?.trim()) {
    issues.push({ field: "name", message: "Report name is required." });
  }

  if (!definition.metrics?.length) {
    issues.push({ field: "metrics", message: "Select at least one metric." });
  }

  if (!definition.groups?.length) {
    issues.push({ field: "groups", message: "Select at least one grouping." });
  }

  const f = definition.filters;
  if (f?.datePreset === "custom") {
    if (!isIsoDate(f.dateFrom) || !isIsoDate(f.dateTo)) {
      issues.push({
        field: "filters",
        message: "Custom date range needs valid From and To dates.",
      });
    } else if (f.dateFrom && f.dateTo && f.dateFrom > f.dateTo) {
      issues.push({
        field: "filters",
        message: "From date must be on or before To date.",
      });
    }
  }

  return { ok: issues.length === 0, issues };
}
