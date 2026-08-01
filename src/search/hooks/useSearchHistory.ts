/**
 * Search history / favourites hook (Sprint A11).
 */

import { useCallback, useEffect, useState } from "react";
import type { SavedSearch, SearchHistoryEntry } from "../models/SearchTypes";
import {
  clearSearchHistory,
  deleteSavedSearch,
  listSavedSearches,
  listSearchHistory,
  saveSearch,
  toggleFavouriteSavedSearch,
  togglePinSavedSearch,
} from "../services/historyService";

export function useSearchHistory() {
  const [history, setHistory] = useState<SearchHistoryEntry[]>([]);
  const [saved, setSaved] = useState<SavedSearch[]>([]);

  const refresh = useCallback(() => {
    setHistory(listSearchHistory());
    setSaved(listSavedSearches());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    history,
    saved,
    refresh,
    clearHistory: () => {
      clearSearchHistory();
      refresh();
    },
    favourite: (text: string) => {
      saveSearch(text);
      refresh();
    },
    togglePin: (id: string) => {
      togglePinSavedSearch(id);
      refresh();
    },
    toggleFavourite: (id: string) => {
      toggleFavouriteSavedSearch(id);
      refresh();
    },
    removeSaved: (id: string) => {
      deleteSavedSearch(id);
      refresh();
    },
  };
}
