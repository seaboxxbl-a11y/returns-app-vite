/**
 * Seaboxx Insights main hook (Sprint A9).
 */

import { useCallback, useState } from "react";
import type { Conversation } from "../models/insights/Conversation";
import type { InsightsResponse } from "../models/insights/InsightsResponse";
import type { Suggestion } from "../models/insights/Suggestion";
import {
  askInsights,
  listInsightSuggestions,
  suggestFollowUps,
} from "../services/insights/insightsService";
import {
  clearConversation,
  loadConversation,
} from "../services/insights/historyService";

export function useInsights() {
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState<InsightsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversation, setConversation] = useState<Conversation>(() =>
    loadConversation()
  );
  const [suggestions] = useState<Suggestion[]>(() => listInsightSuggestions());

  const ask = useCallback(async (text?: string) => {
    const q = (text ?? question).trim();
    if (!q) {
      setError("Enter a business question.");
      return null;
    }
    setQuestion(q);
    setLoading(true);
    setError(null);
    try {
      const result = await askInsights({
        question: { text: q, askedAt: new Date().toISOString() },
        generatedBy: "Seaboxx Insights",
      });
      setResponse(result);
      setConversation(loadConversation());
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setResponse(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [question]);

  const reset = useCallback(() => {
    setQuestion("");
    setResponse(null);
    setError(null);
    setConversation(clearConversation());
  }, []);

  const followUps = response
    ? suggestFollowUps(response.request.question.text)
    : suggestions.slice(0, 6);

  return {
    question,
    setQuestion,
    response,
    loading,
    error,
    conversation,
    suggestions,
    followUps,
    ask,
    reset,
  };
}
