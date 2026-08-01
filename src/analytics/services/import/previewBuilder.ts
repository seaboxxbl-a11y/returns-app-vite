/**
 * Preview builder — architecture stub (Sprint A2).
 */

import type {
  AnalyticsImportPreview,
  AnalyticsImportSourceType,
  AnalyticsValidationResult,
} from "../../models/import";

export function buildImportPreview(input: {
  importType: AnalyticsImportSourceType;
  rowsRead?: number;
  validation?: AnalyticsValidationResult;
  durationMs?: number;
}): AnalyticsImportPreview {
  const rowsRead = input.rowsRead ?? 0;
  const rejected = input.validation?.errorCount ?? 0;
  return {
    importType: input.importType,
    rowsRead,
    rowsAccepted: Math.max(0, rowsRead - rejected),
    rowsUpdated: 0,
    rowsSkipped: 0,
    rowsRejected: rejected,
    warnings: (input.validation?.issues ?? [])
      .filter((i) => i.severity === "warning")
      .map((i) => i.message),
    errors: (input.validation?.issues ?? [])
      .filter((i) => i.severity === "error")
      .map((i) => i.message),
    durationMs: input.durationMs ?? 0,
    sampleRows: [],
  };
}

/** Placeholder preview for UI workflow demos (no real file content). */
export function buildPlaceholderPreview(
  importType: AnalyticsImportSourceType
): AnalyticsImportPreview {
  return {
    importType,
    rowsRead: 0,
    rowsAccepted: 0,
    rowsUpdated: 0,
    rowsSkipped: 0,
    rowsRejected: 0,
    warnings: ["Preview is a placeholder — Excel parsing is not enabled yet."],
    errors: [],
    durationMs: 0,
    sampleRows: [],
  };
}
