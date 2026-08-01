/**
 * Audit date / filter helpers (Sprint A12).
 */

import type { AuditDatePreset, AuditFilters } from "../models/AuditTypes";

function iso(d: Date): string {
  return d.toISOString();
}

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

export function resolveAuditDateRange(
  filters: Pick<AuditFilters, "preset" | "dateFrom" | "dateTo">,
  now = new Date()
): { from: string | null; to: string | null; label: string } {
  const preset: AuditDatePreset = filters.preset ?? "thisMonth";

  if (preset === "all") {
    return { from: null, to: null, label: "All time" };
  }
  if (preset === "custom") {
    return {
      from: filters.dateFrom ? new Date(filters.dateFrom).toISOString() : null,
      to: filters.dateTo
        ? endOfDay(new Date(filters.dateTo)).toISOString()
        : null,
      label: "Custom range",
    };
  }
  if (preset === "today") {
    return {
      from: iso(startOfDay(now)),
      to: iso(endOfDay(now)),
      label: "Today",
    };
  }
  if (preset === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    return {
      from: iso(startOfDay(y)),
      to: iso(endOfDay(y)),
      label: "Yesterday",
    };
  }
  if (preset === "thisWeek") {
    return {
      from: iso(startOfWeek(now)),
      to: iso(endOfDay(now)),
      label: "This Week",
    };
  }
  // thisMonth
  return {
    from: iso(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: iso(endOfDay(now)),
    label: "This Month",
  };
}

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatAuditTimestamp(isoStr: string): string {
  return new Date(isoStr).toLocaleString("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
