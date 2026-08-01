export type ParserValidationSeverity = "error" | "warning";

export type ParserValidationIssue = {
  code: string;
  severity: ParserValidationSeverity;
  message: string;
  rowIndex?: number;
  field?: string;
};
