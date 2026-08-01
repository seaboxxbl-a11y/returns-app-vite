/**
 * Universal search hook (Sprint A11).
 */

import { useCallback, useEffect, useState } from "react";
import type {
  SearchResult,
  UnifiedSearchResponse,
} from "../models/SearchTypes";
import { runUniversalSearch } from "../services/searchService";

export function useUniversalSearch(debounceMs = 180) {
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState<UnifiedSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const text = query.trim();
    if (!text) {
      setResponse(null);
      setLoading(false);
      setActiveIndex(0);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError(null);
      void runUniversalSearch({ text, limit: 40 }, { recordHistory: false })
        .then((res) => {
          if (cancelled) return;
          setResponse(res);
          setActiveIndex(0);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : String(err));
          setResponse(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, debounceMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, debounceMs]);

  const commitSearch = useCallback(async (text?: string) => {
    const q = (text ?? query).trim();
    if (!q) return null;
    setQuery(q);
    setLoading(true);
    setError(null);
    try {
      const res = await runUniversalSearch({ text: q, limit: 40 }, { recordHistory: true });
      setResponse(res);
      setActiveIndex(0);
      return res;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return null;
    } finally {
      setLoading(false);
    }
  }, [query]);

  const flat: SearchResult[] = response?.flat ?? [];
  const activeResult = flat[activeIndex] ?? null;

  const moveActive = useCallback(
    (delta: number) => {
      if (!flat.length) return;
      setActiveIndex((i) => {
        const next = i + delta;
        if (next < 0) return flat.length - 1;
        if (next >= flat.length) return 0;
        return next;
      });
    },
    [flat.length]
  );

  return {
    query,
    setQuery,
    response,
    loading,
    error,
    flat,
    activeIndex,
    setActiveIndex,
    activeResult,
    moveActive,
    commitSearch,
  };
}
