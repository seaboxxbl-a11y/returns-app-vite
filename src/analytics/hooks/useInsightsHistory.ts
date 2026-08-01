/**
 * Insights history hook (Sprint A9).
 */

import { useCallback, useEffect, useState } from "react";
import type { InsightsHistoryEntry } from "../models/insights/InsightsHistory";
import {
  clearInsightsHistory,
  listInsightsHistory,
} from "../services/insights/historyService";

export function useInsightsHistory() {
  const [entries, setEntries] = useState<InsightsHistoryEntry[]>([]);

  const refresh = useCallback(() => {
    setEntries(listInsightsHistory());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const clear = useCallback(() => {
    clearInsightsHistory();
    refresh();
  }, [refresh]);

  return { entries, refresh, clear };
}
