/**
 * Cache manager for identical Analytics queries (Sprint A5).
 */

import type { AnalyticsResult } from "./queryTypes";

type CacheEntry = {
  result: AnalyticsResult;
  at: number;
};

const MAX_ENTRIES = 64;
const TTL_MS = 5 * 60 * 1000;
const store = new Map<string, CacheEntry>();

export function getCachedQuery(key: string): AnalyticsResult | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > TTL_MS) {
    store.delete(key);
    return null;
  }
  return {
    ...entry.result,
    meta: { ...entry.result.meta, cacheHit: true },
  };
}

export function setCachedQuery(key: string, result: AnalyticsResult): void {
  if (store.size >= MAX_ENTRIES) {
    const first = store.keys().next().value;
    if (first) store.delete(first);
  }
  store.set(key, {
    result: { ...result, meta: { ...result.meta, cacheHit: false } },
    at: Date.now(),
  });
}

export function clearQueryCache(): void {
  store.clear();
}

export function queryCacheStats(): { size: number; max: number; ttlMs: number } {
  return { size: store.size, max: MAX_ENTRIES, ttlMs: TTL_MS };
}
