/**
 * Executive Dashboard hook (Sprint C4).
 */

import { useCallback, useEffect, useState } from "react";
import type { DashboardSnapshot } from "../models/DashboardMetrics";
import { loadExecutiveDashboardSnapshot } from "../services/dashboardAggregator";

export function useExecutiveDashboard(autoLoad = true) {
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(autoLoad);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await loadExecutiveDashboardSnapshot();
      setSnapshot(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (autoLoad) void reload();
  }, [autoLoad, reload]);

  return { snapshot, loading, error, reload };
}
