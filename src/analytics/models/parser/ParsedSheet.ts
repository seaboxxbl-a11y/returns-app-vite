import type { ParsedColumn } from "./ParsedColumn";
import type { ParsedRow } from "./ParsedRow";

export type ParsedSheet = {
  sheetName: string;
  headerRowIndex: number;
  columns: ParsedColumn[];
  rows: ParsedRow[];
  rowsIgnored: number;
};
