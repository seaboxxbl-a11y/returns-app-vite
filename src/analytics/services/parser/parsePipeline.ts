/**
 * Analytics Excel parse pipeline (Sprint A3).
 * In-memory only. No Firestore. No report calculations.
 */

import type { AnalyticsImportSourceType } from "../../models/import";
import type { ParserResult, ParserValidationIssue } from "../../models/parser";
import { getSoftRequiredGroups, COLUMN_ALIASES_BY_SOURCE } from "./columnAliases";
import { mapHeaderRow } from "./columnMapper";
import {
  loadWorkbookFromBuffer,
  loadWorkbookFromFile,
  type LoadedSheetMatrix,
} from "./excelLoader";
import { detectHeaderRow } from "./headerDetector";
import { AnalyticsParserError } from "./parserErrors";
import { buildPreviewRows } from "./previewBuilder";
import { parseDataRows, parseDataRowsChunked } from "./rowParser";
import { buildStatistics } from "./statisticsBuilder";
import { detectWorksheet } from "./worksheetDetector";
import { runImportDataQualityChecks } from "../import/dataQualityChecks";

export type ParseProgress = {
  phase: string;
  percent: number;
  detail?: string;
};

export async function parseAnalyticsWorkbook(
  file: File,
  sourceType: AnalyticsImportSourceType,
  onProgress?: (p: ParseProgress) => void
): Promise<ParserResult> {
  const started = performance.now();
  onProgress?.({ phase: "Loading workbook", percent: 5 });

  const loaded = await loadWorkbookFromFile(file);
  return finalizeParse(loaded, sourceType, started, onProgress, true);
}

export async function parseAnalyticsBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  sourceType: AnalyticsImportSourceType,
  onProgress?: (p: ParseProgress) => void
): Promise<ParserResult> {
  const started = performance.now();
  onProgress?.({ phase: "Loading workbook", percent: 5 });
  const loaded = loadWorkbookFromBuffer(buffer, fileName);
  return finalizeParse(loaded, sourceType, started, onProgress, false);
}

async function finalizeParse(
  loaded: LoadedSheetMatrix,
  sourceType: AnalyticsImportSourceType,
  started: number,
  onProgress: ((p: ParseProgress) => void) | undefined,
  chunked: boolean
): Promise<ParserResult> {
  onProgress?.({ phase: "Detecting worksheet", percent: 15 });
  const ws = detectWorksheet(loaded.sheets, sourceType);
  if (!ws.sheetName || ws.score < 1) {
    throw new AnalyticsParserError(
      "Unsupported worksheet — could not detect known Analytics headers.",
      "unsupported_worksheet"
    );
  }

  const matrix = loaded.sheets[ws.sheetName] ?? [];
  if (!matrix.length) {
    throw new AnalyticsParserError(
      "Empty workbook — selected worksheet has no rows.",
      "empty_workbook"
    );
  }

  onProgress?.({ phase: "Detecting headers", percent: 25 });
  const header = detectHeaderRow(matrix, sourceType);
  if (!header.found) {
    const bestRow = matrix[header.headerRowIndex] ?? [];
    const mapping = mapHeaderRow(bestRow, sourceType);
    const expected = COLUMN_ALIASES_BY_SOURCE[sourceType].map((d) => d.field);
    const matched = [...mapping.mappedFields];
    const unmatchedExpected = expected.filter((f) => !mapping.mappedFields.has(f));
    const seenHeaders = bestRow
      .map((c) => String(c ?? "").trim())
      .filter(Boolean);
    throw new AnalyticsParserError(
      [
        "Could not detect a header row with known column aliases.",
        `Best candidate row ${header.headerRowIndex + 1} scored ${header.score} (need ≥ 2).`,
        `Headers seen: ${seenHeaders.join(" | ") || "(none)"}`,
        `Matched fields: ${matched.join(", ") || "(none)"}`,
        `Expected fields not matched: ${unmatchedExpected.join(", ") || "(none)"}`,
      ].join(" "),
      "missing_columns"
    );
  }

  onProgress?.({ phase: "Mapping columns", percent: 35 });
  const mapping = mapHeaderRow(matrix[header.headerRowIndex] ?? [], sourceType);

  const issues: ParserValidationIssue[] = [];

  if (mapping.duplicateHeaders.length) {
    issues.push({
      code: "duplicate_headers",
      severity: "warning",
      message: `Duplicate headers: ${mapping.duplicateHeaders.join(", ")}`,
    });
  }

  if (mapping.missingRequired.length) {
    issues.push({
      code: "missing_required_columns",
      severity: "error",
      message: `Missing required columns: ${mapping.missingRequired.join(", ")}`,
    });
  }

  for (const group of getSoftRequiredGroups(sourceType)) {
    const ok = group.some((f) => mapping.mappedFields.has(f));
    if (!ok) {
      issues.push({
        code: "missing_required_columns",
        severity: "error",
        message: `Missing one of: ${group.join(" / ")}`,
      });
    }
  }

  const hardFail = issues.some(
    (i) => i.severity === "error" && i.code === "missing_required_columns"
  );

  onProgress?.({ phase: "Reading rows", percent: 45 });

  const batch = chunked
    ? await parseDataRowsChunked(
        matrix,
        header.headerRowIndex,
        mapping.columns,
        sourceType,
        (processed, total) => {
          const pct =
            45 + Math.round((Math.min(processed, total) / Math.max(total, 1)) * 40);
          onProgress?.({
            phase: "Reading rows",
            percent: Math.min(pct, 85),
            detail: `${processed.toLocaleString()} / ${total.toLocaleString()}`,
          });
        }
      )
    : parseDataRows(
        matrix,
        header.headerRowIndex,
        mapping.columns,
        sourceType,
        (processed, total) => {
          const pct =
            45 + Math.round((Math.min(processed, total) / Math.max(total, 1)) * 40);
          onProgress?.({
            phase: "Reading rows",
            percent: Math.min(pct, 85),
            detail: `${processed.toLocaleString()} / ${total.toLocaleString()}`,
          });
        }
      );

  issues.push(...batch.issues);
  if (sourceType === "journalDeVente") {
    issues.push(...runImportDataQualityChecks(batch.rows));
  }

  onProgress?.({ phase: "Building statistics", percent: 90 });
  const statistics = buildStatistics(batch.rows, batch.ignored);
  const previewRows = buildPreviewRows(batch.rows);

  onProgress?.({ phase: "Preview ready", percent: 100 });

  const result: ParserResult = {
    ok: !hardFail,
    importType: sourceType,
    fileName: loaded.fileName,
    worksheetName: ws.sheetName,
    headerRowIndex: header.headerRowIndex,
    columns: mapping.columns,
    columnMatches: mapping.matches,
    rowsRead: batch.rows.length,
    rowsIgnored: batch.ignored,
    rows: batch.rows,
    previewRows,
    statistics,
    issues,
    durationMs: Math.round(performance.now() - started),
  };

  return result;
}
