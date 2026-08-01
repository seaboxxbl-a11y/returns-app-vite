import type { ParsedSheet } from "./ParsedSheet";

export type ParsedWorkbook = {
  fileName: string;
  sheetNames: string[];
  selectedSheetName: string;
  sheet: ParsedSheet;
};
