/**
 * Management Reports hook (Sprint 12) — read-only, single load.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  computeReportsDataset,
  DEFAULT_REPORTS_FILTERS,
  exportReports,
  loadReportsRaw,
  type ReportsDataset,
  type ReportsFilters,
  type ReportsRaw,
} from "../services/reportsService";

export function useReports() {
  const [raw, setRaw] = useState<ReportsRaw | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ReportsFilters>(DEFAULT_REPORTS_FILTERS);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const data = await loadReportsRaw();
        if (!cancelled) setRaw(data);
      } catch (e) {
        if (!cancelled) {
          setRaw(null);
          setError(e instanceof Error ? e.message : "Failed to load reports.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const dataset: ReportsDataset | null = useMemo(() => {
    if (!raw) return null;
    return computeReportsDataset(raw, filters);
  }, [raw, filters]);

  const updateFilters = useCallback((patch: Partial<ReportsFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_REPORTS_FILTERS);
  }, []);

  const exportCurrent = useCallback(
    (format: "csv" | "excel" | "pdf") => {
      if (!dataset) return;
      exportReports(dataset, format);
    },
    [dataset]
  );

  return {
    loading,
    error,
    filters,
    updateFilters,
    clearFilters,
    dataset,
    exportCurrent,
    reload: () => setTick((n) => n + 1),
  };
}
