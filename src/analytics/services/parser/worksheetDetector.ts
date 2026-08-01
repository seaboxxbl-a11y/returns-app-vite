/**
 * Worksheet detector — picks best sheet by header alias score (Sprint A3).
 */

import type { AnalyticsImportSourceType } from "../../models/import";
import { detectHeaderRow } from "./headerDetector";

export type WorksheetDetectionResult = {
  sheetName: string;
  headerRowIndex: number;
  score: number;
  candidates: { sheetName: string; score: number }[];
};

export function detectWorksheet(
  sheets: Record<string, unknown[][]>,
  sourceType: AnalyticsImportSourceType
): WorksheetDetectionResult {
  const sheetNames = Object.keys(sheets);
  if (sheetNames.length === 0) {
    return {
      sheetName: "",
      headerRowIndex: 0,
      score: 0,
      candidates: [],
    };
  }

  const candidates = sheetNames.map((sheetName) => {
    const matrix = sheets[sheetName] ?? [];
    const header = detectHeaderRow(matrix, sourceType);
    return {
      sheetName,
      score: header.score,
      headerRowIndex: header.headerRowIndex,
      found: header.found,
    };
  });

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];

  return {
    sheetName: best.sheetName,
    headerRowIndex: best.headerRowIndex,
    score: best.score,
    candidates: candidates.map((c) => ({
      sheetName: c.sheetName,
      score: c.score,
    })),
  };
}
