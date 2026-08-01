/**
 * Comparison Studio orchestration (Sprint A7).
 * Builds queries and calls runAnalyticsQuery() — no business calculations.
 */

import type { ComparisonRequest } from "../../models/comparison/ComparisonRequest";
import type { ComparisonResult } from "../../models/comparison/ComparisonResult";
import { buildExecutiveDemoFacts } from "../executiveDashboardService";
import { runAnalyticsQuery } from "../query/queryEngine";
import type { AnalyticsFactRow } from "../query/queryTypes";
import { buildAnalyticsQueryFromComparison } from "./comparisonRequestBuilder";
import { pushComparisonHistory } from "./comparisonHistoryService";
import { validateComparisonRequest } from "./comparisonValidator";

export type RunComparisonOptions = {
  /** Optional in-memory facts (tests / demo). */
  facts?: AnalyticsFactRow[];
  /** Skip writing to local history. */
  skipHistory?: boolean;
};

export async function runComparisonStudio(
  request: ComparisonRequest,
  options: RunComparisonOptions = {}
): Promise<ComparisonResult> {
  const validation = validateComparisonRequest(request);
  if (!validation.ok) {
    throw new Error(validation.issues.map((i) => i.message).join(" "));
  }

  const query = buildAnalyticsQueryFromComparison(request);
  let result = await runAnalyticsQuery(query, {
    facts: options.facts,
  });

  let usingDemoData = Boolean(options.facts);
  if (!options.facts && result.summary.filteredRowCount === 0) {
    const demo = buildExecutiveDemoFacts();
    result = await runAnalyticsQuery(query, { facts: demo });
    usingDemoData = true;
  }

  if (!options.skipHistory) {
    pushComparisonHistory({
      request,
      usingDemoData,
      durationMs: result.meta.durationMs,
    });
  }

  return {
    request,
    result,
    usingDemoData,
    ranAt: new Date().toISOString(),
  };
}

export { buildAnalyticsQueryFromComparison } from "./comparisonRequestBuilder";
export { validateComparisonRequest } from "./comparisonValidator";
