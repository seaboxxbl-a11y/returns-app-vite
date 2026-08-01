/**
 * Parser error helpers (Sprint A3).
 */

export class AnalyticsParserError extends Error {
  code:
    | "invalid_file"
    | "empty_workbook"
    | "unsupported_worksheet"
    | "missing_columns"
    | "unknown";

  constructor(
    message: string,
    code:
      | "invalid_file"
      | "empty_workbook"
      | "unsupported_worksheet"
      | "missing_columns"
      | "unknown" = "unknown"
  ) {
    super(message);
    this.name = "AnalyticsParserError";
    this.code = code;
  }
}

export function assertExcelFile(file: File): void {
  const name = file.name.toLowerCase();
  if (
    !name.endsWith(".xlsx") &&
    !name.endsWith(".xls") &&
    !name.endsWith(".csv")
  ) {
    throw new AnalyticsParserError(
      "Invalid file. Please upload an Excel (.xlsx / .xls) or CSV file.",
      "invalid_file"
    );
  }
  if (!file.size) {
    throw new AnalyticsParserError("The selected file is empty.", "invalid_file");
  }
}
