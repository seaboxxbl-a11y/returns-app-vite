/**
 * Report serializer (Sprint A8).
 */

import {
  createEmptyReportDefinition,
  type ReportDefinition,
} from "../../models/reports/ReportDefinition";

export function serializeReportDefinition(definition: ReportDefinition): string {
  return JSON.stringify(definition);
}

export function deserializeReportDefinition(
  raw: string
): ReportDefinition | null {
  try {
    const parsed = JSON.parse(raw) as ReportDefinition;
    if (!parsed || typeof parsed !== "object") return null;
    if (!Array.isArray(parsed.metrics) || !Array.isArray(parsed.groups)) {
      return null;
    }
    return {
      ...createEmptyReportDefinition(),
      ...parsed,
      filters: { ...createEmptyReportDefinition().filters, ...parsed.filters },
      layout: { ...createEmptyReportDefinition().layout, ...parsed.layout },
      columns: parsed.columns ?? [],
      sort: parsed.sort ?? [],
    };
  } catch {
    return null;
  }
}

export function cloneReportDefinition(
  definition: ReportDefinition
): ReportDefinition {
  return JSON.parse(JSON.stringify(definition)) as ReportDefinition;
}
