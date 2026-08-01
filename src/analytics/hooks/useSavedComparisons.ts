/**
 * Saved comparisons / favourites / presets hook (Sprint A7).
 */

import { useCallback, useEffect, useState } from "react";
import type { ComparisonFavourite } from "../models/comparison/ComparisonFavourite";
import type { ComparisonHistoryEntry } from "../models/comparison/ComparisonHistory";
import type { ComparisonPreset } from "../models/comparison/ComparisonPreset";
import type { ComparisonRequest } from "../models/comparison/ComparisonRequest";
import {
  deleteComparisonFavourite,
  listComparisonFavourites,
  saveComparisonFavourite,
  togglePinComparisonFavourite,
} from "../services/comparison/comparisonFavouriteService";
import {
  clearComparisonHistory,
  listComparisonHistory,
} from "../services/comparison/comparisonHistoryService";
import { listComparisonPresets } from "../services/comparison/comparisonPresetService";

export function useSavedComparisons() {
  const [favourites, setFavourites] = useState<ComparisonFavourite[]>([]);
  const [presets, setPresets] = useState<ComparisonPreset[]>([]);
  const [history, setHistory] = useState<ComparisonHistoryEntry[]>([]);

  const refresh = useCallback(() => {
    setFavourites(listComparisonFavourites());
    setPresets(listComparisonPresets());
    setHistory(listComparisonHistory());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveFavourite = useCallback(
    (name: string, request: ComparisonRequest, existingId?: string) => {
      const saved = saveComparisonFavourite(name, request, existingId);
      refresh();
      return saved;
    },
    [refresh]
  );

  const removeFavourite = useCallback(
    (id: string) => {
      deleteComparisonFavourite(id);
      refresh();
    },
    [refresh]
  );

  const togglePin = useCallback(
    (id: string) => {
      togglePinComparisonFavourite(id);
      refresh();
    },
    [refresh]
  );

  const clearHistory = useCallback(() => {
    clearComparisonHistory();
    refresh();
  }, [refresh]);

  return {
    favourites,
    presets,
    history,
    refresh,
    saveFavourite,
    removeFavourite,
    togglePin,
    clearHistory,
  };
}
