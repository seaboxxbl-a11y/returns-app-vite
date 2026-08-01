/**
 * Validation result model (Sprint A2).
 */

export type AnalyticsValidationSeverity = "error" | "warning" | "info";

export type AnalyticsValidationCode =
  | "missing_customer_code"
  | "missing_invoice_number"
  | "invalid_date"
  | "invalid_quantity"
  | "missing_product"
  | "missing_supplier"
  | "missing_collection"
  | "unknown_salesperson"
  | "duplicate_row"
  | "custom";

export type AnalyticsValidationIssue = {
  code: AnalyticsValidationCode;
  severity: AnalyticsValidationSeverity;
  message: string;
  rowIndex?: number;
  field?: string;
};

export type AnalyticsValidationResult = {
  ok: boolean;
  issueCount: number;
  errorCount: number;
  warningCount: number;
  issues: AnalyticsValidationIssue[];
};
