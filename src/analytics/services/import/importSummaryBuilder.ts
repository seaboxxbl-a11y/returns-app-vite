/**
 * Import summary builder — architecture stub (Sprint A2).
 */

import type {
  AnalyticsImportPreview,
  AnalyticsImportSummary,
} from "../../models/import";

export function buildImportSummary(
  preview: AnalyticsImportPreview,
  elapsedMs: number
): AnalyticsImportSummary {
  return {
    imported: preview.rowsAccepted,
    updated: preview.rowsUpdated,
    skipped: preview.rowsSkipped,
    rejected: preview.rowsRejected,
    duplicateRecords: 0,
    validationErrors: preview.errors.length,
    elapsedMs,
    status: preview.errors.length > 0 ? "partial" : "success",
    message:
      "Placeholder summary — no data was written. Import execution is not enabled yet.",
  };
}
