/**
 * Load Credit Control dashboard aggregates once per mount (read-only).
 */

import { useEffect, useState } from "react";
import {
  loadCreditControlDashboard,
  type CreditControlDashboardData,
} from "../services/dashboardService";

type State = {
  data: CreditControlDashboardData | null;
  loading: boolean;
  error: string | null;
};

export function useCreditControlDashboard(): State & { reload: () => void } {
  const [data, setData] = useState<CreditControlDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const result = await loadCreditControlDashboard();
        if (!cancelled) setData(result);
      } catch (e) {
        if (!cancelled) {
          setData(null);
          setError(
            e instanceof Error ? e.message : "Failed to load dashboard."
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

  return {
    data,
    loading,
    error,
    reload: () => setTick((n) => n + 1),
  };
}
