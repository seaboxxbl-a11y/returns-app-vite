/**
 * Local intent parser (Sprint A9).
 * Isolated behind InsightsParser — replaceable with AI later.
 */

import type { BusinessIntent } from "../../models/insights/BusinessIntent";
import type {
  InsightsParser,
  InsightsParserResult,
} from "../../models/insights/Conversation";
import { extractCompareYears } from "./dateResolver";
import { extractEntities } from "./entityExtractor";
import { resolveFilters } from "./filterResolver";

function parseLimit(question: string, fallback = 10): number {
  const m =
    question.match(/\btop\s+(\d+)\b/i) ||
    question.match(/\bbottom\s+(\d+)\b/i) ||
    question.match(/\bfirst\s+(\d+)\b/i);
  if (m) return Math.min(100, Math.max(1, Number(m[1])));
  return fallback;
}

export function parseIntent(question: string): BusinessIntent {
  const q = question.toLowerCase().trim();
  const signals: string[] = [];
  const years = extractCompareYears(question);

  if (years || /\bcompare\b/.test(q) || /\bvs\.?\b/.test(q) || /\bversus\b/.test(q)) {
    signals.push("comparison");
    return {
      kind: "comparison",
      confidence: 0.9,
      compareYears: years ?? undefined,
      rawSignals: signals,
    };
  }

  if (/stopped buying|churn|inactive customers|no longer buying/.test(q)) {
    signals.push("stoppedBuying");
    return { kind: "stoppedBuying", confidence: 0.85, limit: 20, rawSignals: signals };
  }

  if (/largest credit|biggest credit|top credit note/.test(q)) {
    signals.push("largestCreditNote");
    return { kind: "largestCreditNote", confidence: 0.88, limit: 10, rawSignals: signals };
  }

  if (/largest invoice|biggest invoice|top invoice/.test(q)) {
    signals.push("largestInvoice");
    return { kind: "largestInvoice", confidence: 0.88, limit: 10, rawSignals: signals };
  }

  if (/best month|strongest month/.test(q)) {
    signals.push("bestMonth");
    return { kind: "bestMonth", confidence: 0.9, ascending: false, rawSignals: signals };
  }

  if (/worst month|weakest month/.test(q)) {
    signals.push("worstMonth");
    return { kind: "worstMonth", confidence: 0.9, ascending: true, rawSignals: signals };
  }

  if (/\bgrowth\b|\byoy\b|\bmom\b/.test(q)) {
    signals.push("growth");
    return { kind: "growth", confidence: 0.85, rawSignals: signals };
  }

  if (/\btrend\b|\bover time\b|\bby month\b|\bmonthly\b/.test(q)) {
    signals.push("trend");
    return { kind: "trend", confidence: 0.8, rawSignals: signals };
  }

  if (/\baverage\b|\bavg\b/.test(q)) {
    signals.push("average");
    return { kind: "average", confidence: 0.8, rawSignals: signals };
  }

  if (/\btotal\b|\bsum\b|\boverall\b/.test(q)) {
    signals.push("totals");
    return { kind: "totals", confidence: 0.75, rawSignals: signals };
  }

  if (/\bmargin\b/.test(q)) {
    signals.push("margin");
    if (/\bbottom\b|\bworst\b/.test(q)) {
      return {
        kind: "bottom",
        confidence: 0.85,
        limit: parseLimit(question, 10),
        ascending: true,
        rawSignals: [...signals, "bottom"],
      };
    }
    if (/\btop\b|\bbest\b|\branking\b/.test(q)) {
      return {
        kind: "top",
        confidence: 0.85,
        limit: parseLimit(question, 10),
        ascending: false,
        rawSignals: [...signals, "top"],
      };
    }
    return { kind: "margin", confidence: 0.8, rawSignals: signals };
  }

  if (/\brevenue\b|\bsales\b/.test(q) && !/\btop\b|\bbottom\b|\bbest\b|\bworst\b/.test(q)) {
    signals.push("revenue");
    return { kind: "revenue", confidence: 0.75, rawSignals: signals };
  }

  if (/\bbottom\b|\bworst\b|\blowest\b/.test(q)) {
    signals.push("bottom");
    return {
      kind: "bottom",
      confidence: 0.9,
      limit: parseLimit(question, 10),
      ascending: true,
      rawSignals: signals,
    };
  }

  if (/\btop\b|\bbest\b|\branking\b|\bleading\b/.test(q)) {
    signals.push("top");
    return {
      kind: "top",
      confidence: 0.9,
      limit: parseLimit(question, 10),
      ascending: false,
      rawSignals: signals,
    };
  }

  signals.push("generic");
  return { kind: "generic", confidence: 0.5, limit: 20, rawSignals: signals };
}

/**
 * Default local parser implementing InsightsParser.
 * Swap this implementation for an AI-backed parser without changing UI/QE.
 */
export const localInsightsParser: InsightsParser = {
  parse(question: string): InsightsParserResult {
    const intent = parseIntent(question);
    const entities = extractEntities(question);
    const filters = resolveFilters(question, entities);
    return { intent, entities, filters };
  },
};

let activeParser: InsightsParser = localInsightsParser;

/** Future AI integration: call setInsightsParser(aiParser) once. */
export function setInsightsParser(parser: InsightsParser): void {
  activeParser = parser;
}

export function getInsightsParser(): InsightsParser {
  return activeParser;
}

export async function parseBusinessQuestion(
  question: string
): Promise<InsightsParserResult> {
  return activeParser.parse(question);
}
