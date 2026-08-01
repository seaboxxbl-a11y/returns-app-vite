/**
 * Saved views hook (Sprint 13).
 */

import { useCallback, useEffect, useState } from "react";
import {
  createSavedView,
  deleteSavedView,
  getDefaultSavedView,
  listSavedViews,
  setDefaultSavedView,
  type SavedView,
  type SavedViewFilters,
} from "../services/savedViewsService";

export function useSavedViews() {
  const [views, setViews] = useState<SavedView[]>([]);
  const [defaultView, setDefaultView] = useState<SavedView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const [list, def] = await Promise.all([
          listSavedViews(),
          getDefaultSavedView(),
        ]);
        if (!cancelled) {
          setViews(list);
          setDefaultView(def);
        }
      } catch (e) {
        if (!cancelled) {
          setViews([]);
          setDefaultView(null);
          setError(
            e instanceof Error ? e.message : "Failed to load saved views."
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

  const save = useCallback(
    async (input: {
      name: string;
      filters: SavedViewFilters;
      sortOrder?: string | null;
      dateFrom?: string | null;
      dateTo?: string | null;
      isDefault?: boolean;
      dashboardEntry?: string | null;
    }) => {
      await createSavedView(input);
      setTick((n) => n + 1);
    },
    []
  );

  const remove = useCallback(async (id: string) => {
    await deleteSavedView(id);
    setTick((n) => n + 1);
  }, []);

  const makeDefault = useCallback(async (id: string) => {
    await setDefaultSavedView(id);
    setTick((n) => n + 1);
  }, []);

  return {
    views,
    defaultView,
    loading,
    error,
    save,
    remove,
    makeDefault,
    reload: () => setTick((n) => n + 1),
  };
}
