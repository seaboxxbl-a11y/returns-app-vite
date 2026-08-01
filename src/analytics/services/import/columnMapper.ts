/**
 * Column mapper — architecture stub (Sprint A2).
 */

import type { AnalyticsImportSourceType } from "../../models/import";

export type ColumnMapping = {
  sourceColumn: string;
  targetField: string;
  required: boolean;
};

export type ColumnMappingResult = {
  sourceType: AnalyticsImportSourceType;
  mappings: ColumnMapping[];
  unmappedHeaders: string[];
  missingRequired: string[];
};

/**
 * Map workbook headers to Analytics model fields.
 * Placeholder — no header inspection yet.
 */
export function mapColumns(
  sourceType: AnalyticsImportSourceType,
  headers: string[] = []
): ColumnMappingResult {
  return {
    sourceType,
    mappings: [],
    unmappedHeaders: [...headers],
    missingRequired: [],
  };
}
