/**
 * Row parser — maps cells using column mapping (Sprint A3).
 */

import type { AnalyticsImportSourceType } from "../../models/import";
import type {
  ParsedColumn,
  ParsedRow,
  ParserValidationIssue,
} from "../../models/parser";
import { COLUMN_ALIASES_BY_SOURCE } from "./columnAliases";
import { cellToDisplayText, isBlankCell } from "./cellReader";
import { parseDateCell } from "./dateParser";
import { parseNumberCell } from "./numberParser";

const CHUNK = 2500;

export type RowParseBatch = {
  rows: ParsedRow[];
  ignored: number;
  issues: ParserValidationIssue[];
};

function fieldKind(
  sourceType: AnalyticsImportSourceType,
  field: string
): "text" | "date" | "number" {
  const def = COLUMN_ALIASES_BY_SOURCE[sourceType].find(
    (d) => d.field === field
  );
  return def?.kind ?? "text";
}

function parseOneRow(
  raw: unknown[],
  excelRowNumber: number,
  rowIndex: number,
  mapped: ParsedColumn[],
  sourceType: AnalyticsImportSourceType
): { row: ParsedRow | null; ignored: boolean; issues: ParserValidationIssue[] } {
  const values: Record<string, string | number | null> = {};
  const rowIssues: string[] = [];
  const issues: ParserValidationIssue[] = [];
  let anyValue = false;

  for (const col of mapped) {
    const field = col.targetField!;
    const cell = raw[col.sourceIndex];
    if (!isBlankCell(cell)) anyValue = true;
    const kind = fieldKind(sourceType, field);

    if (kind === "date") {
      const d = parseDateCell(cell);
      if (d.invalid) {
        rowIssues.push(`Invalid date in ${field}`);
        issues.push({
          code: "invalid_date",
          severity: "warning",
          message: `Invalid date at row ${excelRowNumber} (${field})`,
          rowIndex: excelRowNumber - 1,
          field,
        });
        values[field] = cellToDisplayText(cell) || null;
      } else {
        values[field] = d.iso;
      }
    } else if (kind === "number") {
      const n = parseNumberCell(cell);
      if (n.invalid) {
        rowIssues.push(`Invalid number in ${field}`);
        issues.push({
          code: "invalid_number",
          severity: "warning",
          message: `Invalid number at row ${excelRowNumber} (${field})`,
          rowIndex: excelRowNumber - 1,
          field,
        });
        values[field] = cellToDisplayText(cell) || null;
      } else {
        values[field] = n.value;
      }
    } else {
      const text = cellToDisplayText(cell);
      values[field] = text || null;
    }
  }

  if (!anyValue) return { row: null, ignored: true, issues: [] };

  if (mapped.some((c) => c.targetField === "invoiceNumber")) {
    if (values.invoiceNumber == null || values.invoiceNumber === "") {
      issues.push({
        code: "blank_invoice",
        severity: "warning",
        message: `Blank invoice at row ${excelRowNumber}`,
        rowIndex: excelRowNumber - 1,
        field: "invoiceNumber",
      });
      rowIssues.push("Blank invoice");
    }
  }

  const hasCustomerCol = mapped.some(
    (c) =>
      c.targetField === "customerCode" || c.targetField === "customerName"
  );
  if (hasCustomerCol) {
    const code = values.customerCode;
    const name = values.customerName;
    if ((code == null || code === "") && (name == null || name === "")) {
      issues.push({
        code: "blank_customer",
        severity: "warning",
        message: `Blank customer at row ${excelRowNumber}`,
        rowIndex: excelRowNumber - 1,
        field: "customerCode",
      });
      rowIssues.push("Blank customer");
    }
  }

  const hasProductCol = mapped.some(
    (c) => c.targetField === "productCode" || c.targetField === "productName"
  );
  if (hasProductCol) {
    const code = values.productCode;
    const name = values.productName;
    if ((code == null || code === "") && (name == null || name === "")) {
      issues.push({
        code: "blank_product",
        severity: "warning",
        message: `Blank product at row ${excelRowNumber}`,
        rowIndex: excelRowNumber - 1,
        field: "productCode",
      });
      rowIssues.push("Blank product");
    }
  }

  return {
    row: {
      rowIndex,
      excelRowNumber,
      values,
      issues: rowIssues,
    },
    ignored: false,
    issues,
  };
}

export function parseDataRows(
  matrix: unknown[][],
  headerRowIndex: number,
  columns: ParsedColumn[],
  sourceType: AnalyticsImportSourceType,
  onProgress?: (processed: number, total: number) => void
): RowParseBatch {
  const mapped = columns.filter((c) => c.targetField);
  const rows: ParsedRow[] = [];
  const issues: ParserValidationIssue[] = [];
  let ignored = 0;
  const dataStart = headerRowIndex + 1;
  const total = Math.max(0, matrix.length - dataStart);

  for (let i = dataStart; i < matrix.length; i++) {
    const result = parseOneRow(
      matrix[i] ?? [],
      i + 1,
      rows.length,
      mapped,
      sourceType
    );
    if (result.ignored) {
      ignored += 1;
    } else if (result.row) {
      rows.push(result.row);
      issues.push(...result.issues);
    }
    const processed = i - dataStart + 1;
    if (onProgress && (processed % CHUNK === 0 || processed === total)) {
      onProgress(processed, total);
    }
  }

  return { rows, ignored, issues };
}

/** Chunked async parse to avoid freezing the main thread. */
export async function parseDataRowsChunked(
  matrix: unknown[][],
  headerRowIndex: number,
  columns: ParsedColumn[],
  sourceType: AnalyticsImportSourceType,
  onProgress?: (processed: number, total: number) => void
): Promise<RowParseBatch> {
  const mapped = columns.filter((c) => c.targetField);
  const rows: ParsedRow[] = [];
  const issues: ParserValidationIssue[] = [];
  let ignored = 0;
  const dataStart = headerRowIndex + 1;
  const total = Math.max(0, matrix.length - dataStart);

  for (let i = dataStart; i < matrix.length; i++) {
    const result = parseOneRow(
      matrix[i] ?? [],
      i + 1,
      rows.length,
      mapped,
      sourceType
    );
    if (result.ignored) ignored += 1;
    else if (result.row) {
      rows.push(result.row);
      issues.push(...result.issues);
    }

    const processed = i - dataStart + 1;
    if (processed % CHUNK === 0) {
      onProgress?.(processed, total);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  onProgress?.(total, total);
  return { rows, ignored, issues };
}
