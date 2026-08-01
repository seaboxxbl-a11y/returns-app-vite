/**
 * Comparison Studio state hook (Sprint A7).
 */

import { useCallback, useEffect, useState } from "react";
import {
  createEmptyComparisonRequest,
  type ComparisonRequest,
} from "../models/comparison/ComparisonRequest";
import type { ComparisonResult } from "../models/comparison/ComparisonResult";
import type { ComparisonValidationIssue } from "../models/comparison/ComparisonResult";
import { cloneComparisonRequest } from "../services/comparison/comparisonSerializer";
import {
  runComparisonStudio,
  validateComparisonRequest,
} from "../services/comparison/comparisonService";

export function useComparisonStudio(initial?: ComparisonRequest) {
  const [draft, setDraft] = useState<ComparisonRequest>(
    () => initial ?? createEmptyComparisonRequest()
  );
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ComparisonValidationIssue[]>([]);

  const updateDraft = useCallback((patch: Partial<ComparisonRequest>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  }, []);

  const replaceDraft = useCallback((next: ComparisonRequest) => {
    setDraft(cloneComparisonRequest(next));
    setIssues([]);
    setError(null);
  }, []);

  const resetDraft = useCallback(() => {
    setDraft(createEmptyComparisonRequest());
    setResult(null);
    setIssues([]);
    setError(null);
  }, []);

  const run = useCallback(async (request?: ComparisonRequest) => {
    const payload = request ?? draft;
    const validation = validateComparisonRequest(payload);
    setIssues(validation.issues);
    if (!validation.ok) {
      setError(validation.issues.map((i) => i.message).join(" "));
      return null;
    }
    setLoading(true);
    setError(null);
    try {
      const bundle = await runComparisonStudio(payload);
      setResult(bundle);
      return bundle;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      setResult(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [draft]);

  useEffect(() => {
    void run(draft);
    // Initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    draft,
    setDraft,
    updateDraft,
    replaceDraft,
    resetDraft,
    result,
    loading,
    error,
    issues,
    run,
  };
}
