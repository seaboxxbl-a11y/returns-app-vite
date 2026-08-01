/**
 * Accountant Workbench hook (Sprint 9) — read-only.
 * One Firestore load; filter/sort memoized in memory.
 * Sprint 11: supports ?promise= query from Dashboard KPI links.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  computeWorkbenchSummary,
  DEFAULT_WORKBENCH_FILTERS,
  filterWorkbenchRows,
  loadWorkbenchDataset,
  sortWorkbenchRows,
  type WorkbenchDataset,
  type WorkbenchFiltersState,
  type WorkbenchQuickFilter,
  type WorkbenchSortDir,
  type WorkbenchSortKey,
  type WorkbenchSummaryStats,
} from "../services/workbenchService";

const PAGE_SIZE = 100;

const PROMISE_QUERY_MAP: Record<string, WorkbenchQuickFilter> = {
  today: "promiseToday",
  tomorrow: "promiseTomorrow",
  broken: "brokenPromises",
  upcoming: "upcomingPromises",
  active: "activePromises",
};

export function useAccountantWorkbench() {
  const [searchParams] = useSearchParams();
  const [dataset, setDataset] = useState<WorkbenchDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const initialQuick =
    PROMISE_QUERY_MAP[searchParams.get("promise") || ""] || "";

  const [filters, setFilters] = useState<WorkbenchFiltersState>(() => ({
    ...DEFAULT_WORKBENCH_FILTERS,
    quickFilter: initialQuick,
  }));
  const [sortKey, setSortKey] = useState<WorkbenchSortKey>("priority");
  const [sortDir, setSortDir] = useState<WorkbenchSortDir>("asc");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const q = searchParams.get("promise") || "";
    const mapped = PROMISE_QUERY_MAP[q];
    if (mapped) {
      setFilters((prev) => ({ ...prev, quickFilter: mapped }));
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const data = await loadWorkbenchDataset();
        if (!cancelled) setDataset(data);
      } catch (e) {
        if (!cancelled) {
          setDataset(null);
          setError(
            e instanceof Error ? e.message : "Failed to load workbench."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  const filteredSorted = useMemo(() => {
    if (!dataset) return [];
    const filtered = filterWorkbenchRows(dataset.rows, filters);
    return sortWorkbenchRows(filtered, sortKey, sortDir);
  }, [dataset, filters, sortKey, sortDir]);

  const summary: WorkbenchSummaryStats = useMemo(
    () => computeWorkbenchSummary(filteredSorted),
    [filteredSorted]
  );

  const totalPages = Math.max(1, Math.ceil(filteredSorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = useMemo(
    () =>
      filteredSorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredSorted, safePage]
  );

  const updateFilters = useCallback(
    (patch: Partial<WorkbenchFiltersState>) => {
      setFilters((prev) => ({ ...prev, ...patch }));
      setPage(1);
    },
    []
  );

  const setQuickFilter = useCallback((quickFilter: WorkbenchQuickFilter) => {
    setFilters((prev) => ({
      ...prev,
      quickFilter: prev.quickFilter === quickFilter ? "" : quickFilter,
      outstandingOnly: true,
    }));
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_WORKBENCH_FILTERS);
    setPage(1);
  }, []);

  const toggleSort = useCallback((key: WorkbenchSortKey) => {
    setSortKey((prev) => {
      if (prev === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        return prev;
      }
      setSortDir(key === "priority" ? "asc" : "desc");
      return key;
    });
  }, []);

  return {
    loading,
    error,
    kpis: dataset?.kpis ?? null,
    documentTypes: dataset?.documentTypes ?? [],
    salespeople: dataset?.salespeople ?? [],
    lastSynchronizationDate: dataset?.lastSynchronizationDate ?? null,
    filters,
    updateFilters,
    setQuickFilter,
    clearFilters,
    sortKey,
    sortDir,
    toggleSort,
    summary,
    pageRows,
    page: safePage,
    setPage,
    totalPages,
    totalFiltered: filteredSorted.length,
    pageSize: PAGE_SIZE,
    reload: () => setTick((n) => n + 1),
  };
}
