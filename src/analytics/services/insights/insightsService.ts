/**
 * Seaboxx Insights orchestration (Sprint A9).
 * parse → translate → runAnalyticsQuery → format.
 * No business calculations. No Firestore. No V/R logic.
 */

import type { InsightsRequest } from "../../models/insights/InsightsRequest";
import type { InsightsResponse } from "../../models/insights/InsightsResponse";
import { buildExecutiveDemoFacts } from "../executiveDashboardService";
import { runAnalyticsQuery } from "../query/queryEngine";
import type { AnalyticsFactRow } from "../query/queryTypes";
import { translateToAnalyticsQuery } from "./analyticsQueryTranslator";
import {
  appendConversationMessage,
  pushInsightsHistory,
} from "./historyService";
import {
  formatInsightCards,
  formatInsightSummary,
  insightsToExportModel,
} from "./insightFormatter";
import { parseBusinessQuestion } from "./intentParser";
import { validateBusinessQuestion } from "./questionValidator";

export type AskInsightsOptions = {
  facts?: AnalyticsFactRow[];
  skipHistory?: boolean;
};

export async function askInsights(
  request: InsightsRequest,
  options: AskInsightsOptions = {}
): Promise<InsightsResponse> {
  const text = request.question.text ?? "";
  const validation = validateBusinessQuestion(text);
  if (!validation.ok) {
    throw new Error(validation.message || "Invalid question");
  }

  const parsed = await parseBusinessQuestion(text);
  const analyticsQuery = translateToAnalyticsQuery({
    question: text,
    intent: parsed.intent,
    entities: parsed.entities,
    filters: parsed.filters,
  });

  let engineResult = await runAnalyticsQuery(analyticsQuery, {
    facts: options.facts,
  });
  let usingDemoData = Boolean(options.facts);

  if (!options.facts && engineResult.summary.filteredRowCount === 0) {
    engineResult = await runAnalyticsQuery(analyticsQuery, {
      facts: buildExecutiveDemoFacts(),
    });
    usingDemoData = true;
  }

  const cards = formatInsightCards(engineResult, parsed.intent);
  const summaryText = formatInsightSummary({
    question: text,
    intent: parsed.intent,
    filters: parsed.filters,
    result: engineResult,
    usingDemoData,
  });

  const exportModel = insightsToExportModel({
    question: text,
    result: engineResult,
    filters: parsed.filters,
    generatedBy: request.generatedBy || "Seaboxx Insights",
  });
  if (usingDemoData) {
    exportModel.meta.usingDemoData = true;
  }

  const response: InsightsResponse = {
    request,
    intent: parsed.intent,
    entities: parsed.entities,
    filters: parsed.filters,
    analyticsQuery,
    engineResult,
    cards,
    summaryText,
    usingDemoData,
    ranAt: new Date().toISOString(),
    exportModel,
  };

  if (!options.skipHistory) {
    pushInsightsHistory({
      question: text,
      summaryText,
      request,
      usingDemoData,
    });
    appendConversationMessage({ role: "user", text });
    appendConversationMessage({
      role: "assistant",
      text: summaryText,
      responseId: response.ranAt,
    });
  }

  return response;
}

export { setInsightsParser, getInsightsParser, localInsightsParser } from "./intentParser";
export { listInsightSuggestions, suggestFollowUps } from "./suggestionEngine";
export { validateBusinessQuestion } from "./questionValidator";
