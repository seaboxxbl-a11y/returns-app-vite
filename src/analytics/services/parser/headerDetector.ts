/**
 * Automatic header-row detection (Sprint A3).
 * Scans early rows until enough known aliases are found.
 */

import type { AnalyticsImportSourceType } from "../../models/import";
import { scoreHeaderRow } from "./columnMapper";

const SCAN_LIMIT = 40;
const MIN_SCORE = 2;

export type HeaderDetectionResult = {
  headerRowIndex: number;
  score: number;
  found: boolean;
};

export function detectHeaderRow(
  matrix: unknown[][],
  sourceType: AnalyticsImportSourceType
): HeaderDetectionResult {
  const limit = Math.min(SCAN_LIMIT, matrix.length);
  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < limit; i++) {
    const row = matrix[i] ?? [];
    const score = scoreHeaderRow(row, sourceType);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
    // Early accept strong match
    if (score >= 4) {
      return { headerRowIndex: i, score, found: true };
    }
  }

  return {
    headerRowIndex: bestIdx,
    score: bestScore,
    found: bestScore >= MIN_SCORE,
  };
}
