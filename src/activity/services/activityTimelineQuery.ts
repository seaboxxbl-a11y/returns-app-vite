/**
 * Activity timeline query helpers (Sprint C2).
 */

import type {
  ActivityDatePreset,
  ActivityTimelineEntry,
  ActivityTimelineFilters,
  ActivityTimelineQueryResult,
} from "../models/ActivityTimelineTypes";
import { loadActivityEntries } from "./activityTimelineStore";

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

function startOfWeek(d: Date): Date {
  const x = startOfDay(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  return x;
}

function resolveDateRange(
  filters: ActivityTimelineFilters,
  now = new Date()
): { from: string | null; to: string | null } {
  if (filters.dateFrom || filters.dateTo) {
    return {
      from: filters.dateFrom ?? null,
      to: filters.dateTo ?? null,
    };
  }
  const p: ActivityDatePreset = filters.preset ?? "thisMonth";
  if (p === "all") return { from: null, to: null };
  if (p === "today") {
    return { from: startOfDay(now).toISOString(), to: endOfDay(now).toISOString() };
  }
  if (p === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return { from: startOfDay(y).toISOString(), to: endOfDay(y).toISOString() };
  }
  if (p === "thisWeek") {
    return { from: startOfWeek(now).toISOString(), to: endOfDay(now).toISOString() };
  }
  return {
    from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
    to: endOfDay(now).toISOString(),
  };
}

function matchesSearch(entry: ActivityTimelineEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  const hay = [
    entry.title,
    entry.description,
    entry.module,
    entry.event,
    entry.customer,
    entry.invoice,
    entry.performedBy,
    entry.referenceId,
    entry.activityId,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return tokens.every((t) => hay.includes(t));
}

export function applyActivityFilters(
  items: ActivityTimelineEntry[],
  filters: ActivityTimelineFilters,
  now = new Date()
): ActivityTimelineEntry[] {
  const range = resolveDateRange(filters, now);
  return items.filter((e) => {
    if (range.from && e.timestamp < range.from) return false;
    if (range.to && e.timestamp > range.to) return false;
    if (filters.module && e.module !== filters.module) return false;
    if (filters.severity && e.severity !== filters.severity) return false;
    if (filters.customer) {
      const q = filters.customer.trim().toLowerCase();
      if (q && !(e.customer ?? "").toLowerCase().includes(q)) return false;
    }
    if (filters.invoice) {
      const q = filters.invoice.trim().toLowerCase();
      if (q && !(e.invoice ?? "").toLowerCase().includes(q)) return false;
    }
    if (filters.user) {
      const q = filters.user.trim().toLowerCase();
      if (q && !(e.performedBy ?? "").toLowerCase().includes(q)) return false;
    }
    if (filters.searchText && !matchesSearch(e, filters.searchText)) return false;
    return true;
  });
}

export function queryActivityTimeline(
  filters: ActivityTimelineFilters = {},
  opts?: { offset?: number; limit?: number }
): ActivityTimelineQueryResult {
  const started = performance.now();
  const offset = opts?.offset ?? 0;
  const limit = opts?.limit ?? 40;
  const all = applyActivityFilters(loadActivityEntries(), filters).sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp)
  );
  const items = all.slice(offset, offset + limit);
  return {
    items,
    total: all.length,
    tookMs: Math.round(performance.now() - started),
    hasMore: offset + items.length < all.length,
  };
}

export function formatActivityTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
