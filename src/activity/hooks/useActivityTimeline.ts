/**
 * Activity Timeline hook (Sprint C2).
 * Newest-first + infinite scroll. Read-only.
 */

import { useCallback, useEffect, useState } from "react";
import type {
  ActivityTimelineEntry,
  ActivityTimelineFilters,
} from "../models/ActivityTimelineTypes";
import { queryActivityTimeline } from "../services/activityTimelineQuery";
import { startActivityTimelineSubscriber } from "../services/activityTimelineSubscriber";
import { subscribeActivityStore } from "../services/activityTimelineStore";

const PAGE_SIZE = 40;

const DEFAULT: ActivityTimelineFilters = {
  preset: "thisMonth",
};

export function useActivityTimeline(initial?: ActivityTimelineFilters) {
  const [filters, setFilters] = useState<ActivityTimelineFilters>(
    initial ?? DEFAULT
  );
  const [items, setItems] = useState<ActivityTimelineEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [tookMs, setTookMs] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selected, setSelected] = useState<ActivityTimelineEntry | null>(null);

  const reload = useCallback(
    (next?: ActivityTimelineFilters) => {
      const f = next ?? filters;
      setLoading(true);
      const result = queryActivityTimeline(f, { offset: 0, limit: PAGE_SIZE });
      setItems(result.items);
      setTotal(result.total);
      setTookMs(result.tookMs);
      setHasMore(result.hasMore);
      setLoading(false);
    },
    [filters]
  );

  useEffect(() => {
    startActivityTimelineSubscriber();
  }, []);

  useEffect(() => {
    reload(filters);
  }, [filters, reload]);

  useEffect(() => {
    return subscribeActivityStore(() => reload());
  }, [reload]);

  const updateFilters = useCallback((patch: Partial<ActivityTimelineFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setSelected(null);
  }, []);

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore || loading) return;
    setLoadingMore(true);
    const result = queryActivityTimeline(filters, {
      offset: items.length,
      limit: PAGE_SIZE,
    });
    setItems((prev) => [...prev, ...result.items]);
    setTotal(result.total);
    setHasMore(result.hasMore);
    setTookMs(result.tookMs);
    setLoadingMore(false);
  }, [filters, hasMore, items.length, loading, loadingMore]);

  return {
    filters,
    updateFilters,
    items,
    total,
    tookMs,
    hasMore,
    loading,
    loadingMore,
    loadMore,
    reload,
    selected,
    select: setSelected,
    clearSelected: () => setSelected(null),
  };
}
