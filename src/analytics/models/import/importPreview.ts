/**
 * Import preview model (Sprint A2).
 */

export type AnalyticsImportPreview = {
  importType: string;
  rowsRead: number;
  rowsAccepted: number;
  rowsUpdated: number;
  rowsSkipped: number;
  rowsRejected: number;
  warnings: string[];
  errors: string[];
  durationMs: number;
  sampleRows: Record<string, string | number | null>[];
};
