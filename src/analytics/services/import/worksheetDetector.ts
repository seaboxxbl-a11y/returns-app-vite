/**
 * Worksheet detector — architecture stub (Sprint A2).
 */

import type { AnalyticsImportSourceType } from "../../models/import";
import type { LoadedWorkbook } from "./workbookLoader";

export type DetectedWorksheet = {
  sheetName: string | null;
  confidence: "none" | "low" | "high";
  candidates: string[];
};

/**
 * Detect the target worksheet for a given import source.
 * Placeholder — returns empty detection until parsing exists.
 */
export function detectWorksheet(
  _workbook: LoadedWorkbook,
  _sourceType: AnalyticsImportSourceType
): DetectedWorksheet {
  return {
    sheetName: null,
    confidence: "none",
    candidates: [],
  };
}
