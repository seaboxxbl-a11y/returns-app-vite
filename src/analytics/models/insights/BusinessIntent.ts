export type BusinessIntentKind =
  | "top"
  | "bottom"
  | "revenue"
  | "margin"
  | "growth"
  | "comparison"
  | "ranking"
  | "trend"
  | "average"
  | "totals"
  | "largestInvoice"
  | "largestCreditNote"
  | "bestMonth"
  | "worstMonth"
  | "stoppedBuying"
  | "generic";

export type BusinessIntent = {
  kind: BusinessIntentKind;
  confidence: number;
  limit?: number;
  ascending?: boolean;
  compareYears?: [number, number];
  rawSignals: string[];
};
