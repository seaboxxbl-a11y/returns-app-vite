/**
 * Excel / CSV workbook loader (Sprint A3).
 * Reads into in-memory matrices. No Firestore.
 */

import * as XLSX from "xlsx";
import { AnalyticsParserError, assertExcelFile } from "./parserErrors";

export type LoadedSheetMatrix = {
  fileName: string;
  sheetNames: string[];
  sheets: Record<string, unknown[][]>;
};

export async function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  assertExcelFile(file);
  return file.arrayBuffer();
}

export function loadWorkbookFromBuffer(
  buffer: ArrayBuffer,
  fileName: string
): LoadedSheetMatrix {
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: "array",
      cellDates: true,
      raw: false,
    });
  } catch {
    throw new AnalyticsParserError(
      "Unable to read workbook. The file may be corrupt.",
      "invalid_file"
    );
  }

  if (!workbook.SheetNames.length) {
    throw new AnalyticsParserError(
      "Empty workbook — no worksheets found.",
      "empty_workbook"
    );
  }

  const sheets: Record<string, unknown[][]> = {};
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: null,
      raw: true,
      blankrows: false,
    }) as unknown[][];
    sheets[name] = matrix;
  }

  return {
    fileName,
    sheetNames: [...workbook.SheetNames],
    sheets,
  };
}

export async function loadWorkbookFromFile(
  file: File
): Promise<LoadedSheetMatrix> {
  const buffer = await readFileAsArrayBuffer(file);
  return loadWorkbookFromBuffer(buffer, file.name);
}
