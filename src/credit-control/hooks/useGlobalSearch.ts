/**
 * Global search hook (Sprint 13) — lazy index, 250ms debounce.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildSearchIndex,
  querySearchIndex,
  type GroupedSearchResults,
  type SearchIndex,
  type SearchResult,
} from "../services/globalSearchService";

const DEBOUNCE_MS = 250;

export function useGlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [loadingIndex, setLoadingIndex] = useState(false);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const loadingRef = useRef(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query), DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [query]);

  const ensureIndex = useCallback(async () => {
    if (index || loadingRef.current) return;
    loadingRef.current = true;
    setLoadingIndex(true);
    setIndexError(null);
    try {
      const built = await buildSearchIndex();
      setIndex(built);
    } catch (e) {
      setIndexError(
        e instanceof Error ? e.message : "Failed to build search index."
      );
    } finally {
      setLoadingIndex(false);
      loadingRef.current = false;
    }
  }, [index]);

  const openSearch = useCallback(() => {
    setOpen(true);
    void ensureIndex();
  }, [ensureIndex]);

  const closeSearch = useCallback(() => {
    setOpen(false);
    setQuery("");
    setDebounced("");
    setSelectedIndex(0);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openSearch]);

  const results: GroupedSearchResults = useMemo(() => {
    if (!index) {
      return {
        customers: [],
        invoices: [],
        promises: [],
        pending: [],
        notes: [],
        reminders: [],
        flat: [],
      };
    }
    return querySearchIndex(index, debounced);
  }, [index, debounced]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [debounced]);

  const selected: SearchResult | null =
    results.flat[selectedIndex] ?? null;

  const moveSelection = useCallback(
    (delta: number) => {
      setSelectedIndex((i) => {
        const max = Math.max(0, results.flat.length - 1);
        return Math.min(max, Math.max(0, i + delta));
      });
    },
    [results.flat.length]
  );

  return {
    open,
    openSearch,
    closeSearch,
    query,
    setQuery,
    results,
    selected,
    selectedIndex,
    setSelectedIndex,
    moveSelection,
    loadingIndex,
    indexError,
    ensureIndex,
  };
}
