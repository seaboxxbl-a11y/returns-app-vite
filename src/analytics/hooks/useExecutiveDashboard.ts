/**
 * Executive Dashboard hook — talks only to runAnalyticsQuery via service.
 */

import { useCallback, useEffect, useState } from "react";
import {
  loadExecutiveDashboard,
  type ExecutiveDashboardBundle,
  type ExecutiveDashboardFilters,
  type ExecutiveDatePreset,
  type ExecutiveComparisonMode,
} from "../services/executiveDashboardService";

const DEFAULT_FILTERS: ExecutiveDashboardFilters = {
  preset: "all",
  comparisonMode: "none",
};

export function useExecutiveDashboard() {
  const [draft, setDraft] = useState<ExecutiveDashboardFilters>(DEFAULT_FILTERS);
  const [applied, setApplied] = useState<ExecutiveDashboardFilters>(DEFAULT_FILTERS);
  const [data, setData] = useState<ExecutiveDashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (filters: ExecutiveDashboardFilters) => {
    setLoading(true);
    setError(null);
    try {
      const bundle = await loadExecutiveDashboard(filters);
      setData(bundle);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(applied);
  }, [applied, reload]);

  const applyFilters = useCallback(() => {
    setApplied({ ...draft });
  }, [draft]);

  const clearFilters = useCallback(() => {
    const next = { ...DEFAULT_FILTERS };
    setDraft(next);
    setApplied(next);
  }, []);

  const setPreset = useCallback((preset: ExecutiveDatePreset) => {
    setDraft((prev) => ({
      ...prev,
      preset,
      comparisonMode: "none",
    }));
  }, []);

  const setComparisonMode = useCallback((comparisonMode: ExecutiveComparisonMode) => {
    setDraft((prev) => ({ ...prev, comparisonMode }));
  }, []);

  return {
    draft,
    setDraft,
    applied,
    setApplied,
    data,
    loading,
    error,
    applyFilters,
    clearFilters,
    setPreset,
    setComparisonMode,
    reload: () => reload(applied),
  };
}
