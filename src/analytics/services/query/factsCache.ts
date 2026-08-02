/**
 * In-memory cache for Analytics facts — avoids duplicate Firestore reads
 * across Executive / Customers / Products / Suppliers / Data Quality.
 * Invalidated after import and on explicit refresh.
 */

import type { AnalyticsFactRow } from "./queryTypes";

type FactsCacheEntry = {
  facts: AnalyticsFactRow[];
  at: number;
  key: string;
};

const TTL_MS = 10 * 60 * 1000;
let entry: FactsCacheEntry | null = null;

export function factsCacheKey(options?: {
  includeSales?: boolean;
  includeInvoices?: boolean;
  includePayments?: boolean;
  includeStock?: boolean;
}): string {
  return JSON.stringify({
    s: options?.includeSales !== false,
    i: options?.includeInvoices !== false,
    p: options?.includePayments !== false,
    k: options?.includeStock !== false,
  });
}

export function getCachedFacts(key: string): AnalyticsFactRow[] | null {
  if (!entry || entry.key !== key) return null;
  if (Date.now() - entry.at > TTL_MS) {
    entry = null;
    return null;
  }
  return entry.facts;
}

export function setCachedFacts(key: string, facts: AnalyticsFactRow[]): void {
  entry = { key, facts, at: Date.now() };
}

export function clearFactsCache(): void {
  entry = null;
}

export function factsCacheStats(): {
  hit: boolean;
  ageMs: number | null;
  rowCount: number;
} {
  if (!entry) return { hit: false, ageMs: null, rowCount: 0 };
  return {
    hit: true,
    ageMs: Date.now() - entry.at,
    rowCount: entry.facts.length,
  };
}
