/**
 * Import summary model (Sprint A2).
 */

export type AnalyticsImportSummary = {
  imported: number;
  updated: number;
  skipped: number;
  rejected: number;
  duplicateRecords: number;
  validationErrors: number;
  elapsedMs: number;
  status: "pending" | "success" | "partial" | "failed";
  message: string;
};
