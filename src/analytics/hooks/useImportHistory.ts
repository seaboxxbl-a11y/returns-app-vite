/**
 * useImportHistory — ax_importHistory (Sprint A4).
 */

import { useCallback, useEffect, useState } from "react";
import type { ImportHistoryRecord } from "../models/import/ImportResult";
import { listAnalyticsImportHistory } from "../services/import/persistence/historyRepository";

export function useImportHistory() {
  const [entries, setEntries] = useState<ImportHistoryRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listAnalyticsImportHistory(50);
      setEntries(rows);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { entries, loading, reload };
}
