import type { ColumnMatch } from "./ColumnMatch";
import type { ParsedColumn } from "./ParsedColumn";
import type { ParsedRow } from "./ParsedRow";
import type { PreviewStatistics } from "./PreviewStatistics";
import type { ParserValidationIssue } from "./ValidationIssue";

export type ParserResult = {
  ok: boolean;
  importType: string;
  fileName: string;
  worksheetName: string;
  headerRowIndex: number;
  columns: ParsedColumn[];
  columnMatches: ColumnMatch[];
  rowsRead: number;
  rowsIgnored: number;
  /** Full in-memory dataset (not persisted). */
  rows: ParsedRow[];
  /** First 100 rows for UI preview. */
  previewRows: ParsedRow[];
  statistics: PreviewStatistics;
  issues: ParserValidationIssue[];
  durationMs: number;
  progressMessage?: string;
  /** SHA-256 of source file bytes (set by import engine). */
  fileHash?: string;
};
