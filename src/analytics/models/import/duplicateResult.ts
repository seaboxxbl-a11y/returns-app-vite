/**
 * Duplicate detection result model (Sprint A2).
 * Strategy interfaces only — no detection logic yet.
 */

export type AnalyticsDuplicateEntity =
  | "customer"
  | "invoice"
  | "product"
  | "supplier"
  | "payment"
  | "stock";

export type AnalyticsDuplicateKeyStrategy = {
  entity: AnalyticsDuplicateEntity;
  fields: string[];
  description: string;
};

export type AnalyticsDuplicateMatch = {
  entity: AnalyticsDuplicateEntity;
  key: string;
  rowIndexes: number[];
  message: string;
};

export type AnalyticsDuplicateResult = {
  hasDuplicates: boolean;
  matchCount: number;
  matches: AnalyticsDuplicateMatch[];
};
