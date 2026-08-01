/**
 * Comparison Studio result wrapper (Sprint A7).
 * Holds AnalyticsResult from the Query Engine — no recalculation.
 */

import type { AnalyticsResult } from "../../services/query/queryTypes";
import type { ComparisonRequest } from "./ComparisonRequest";

export type ComparisonResult = {
  request: ComparisonRequest;
  /** Primary engine result (includes comparison when periodVsPeriod). */
  result: AnalyticsResult;
  usingDemoData: boolean;
  ranAt: string;
};

export type ComparisonValidationIssue = {
  field: string;
  message: string;
};

export type ComparisonValidationResult = {
  ok: boolean;
  issues: ComparisonValidationIssue[];
};
