/**
 * Query helpers (Sprint A5).
 */

import type { AnalyticsFilter } from "./queryTypes";

export function stableHash(input: unknown): string {
  const s = JSON.stringify(input);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const m = String(value)
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Local calendar date — never UTC (toISOString shifts Mauritius/etc.). */
export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function startOfWeek(d: Date): Date {
  const x = new Date(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function startOfQuarter(d: Date): Date {
  const q = Math.floor(d.getMonth() / 3) * 3;
  return new Date(d.getFullYear(), q, 1);
}

export function startOfYear(d: Date): Date {
  return new Date(d.getFullYear(), 0, 1);
}

export function fiscalYearKey(d: Date, fiscalYearStartMonth = 7): string {
  const m = d.getMonth() + 1;
  const y = d.getFullYear();
  const fy = m >= fiscalYearStartMonth ? y + 1 : y;
  return `FY${fy}`;
}

export function weekKey(d: Date): string {
  return `W${toIsoDate(startOfWeek(d))}`;
}

export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function quarterKey(d: Date): string {
  const q = Math.floor(d.getMonth() / 3) + 1;
  return `${d.getFullYear()}-Q${q}`;
}

export function yearKey(d: Date): string {
  return String(d.getFullYear());
}

export function dayKey(d: Date): string {
  return toIsoDate(d);
}

export function inList(
  value: string | null | undefined,
  list: string[] | undefined
): boolean {
  if (!list || list.length === 0) return true;
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return list.some((x) => x.trim().toLowerCase() === v);
}

export function matchesSearch(
  haystacks: Array<string | null | undefined>,
  search: string | null | undefined
): boolean {
  const q = (search || "").trim().toLowerCase();
  if (!q) return true;
  return haystacks.some((h) => (h || "").toLowerCase().includes(q));
}

export function resolveDateBounds(
  filters: AnalyticsFilter | undefined,
  now = new Date()
): { from: string | null; to: string | null } {
  if (!filters) return { from: null, to: null };
  if (filters.dateFrom || filters.dateTo) {
    return { from: filters.dateFrom || null, to: filters.dateTo || null };
  }
  const preset = filters.datePreset;
  if (!preset || preset === "custom") return { from: null, to: null };

  const to = toIsoDate(now);
  let fromDate: Date;
  switch (preset) {
    case "week":
      fromDate = startOfWeek(now);
      break;
    case "month":
      fromDate = startOfMonth(now);
      break;
    case "quarter":
      fromDate = startOfQuarter(now);
      break;
    case "year":
      fromDate = startOfYear(now);
      break;
    case "fiscalYear": {
      const startMonth = (filters.fiscalYearStartMonth ?? 7) - 1;
      const m = now.getMonth();
      const y = m >= startMonth ? now.getFullYear() : now.getFullYear() - 1;
      fromDate = new Date(y, startMonth, 1);
      break;
    }
    default:
      return { from: null, to: null };
  }
  return { from: toIsoDate(fromDate), to };
}

export function growthPercent(
  current: number,
  previous: number
): number | null {
  if (!Number.isFinite(previous) || previous === 0) {
    if (current === 0) return 0;
    return null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function safeNumber(n: unknown): number {
  const v = typeof n === "number" ? n : Number(n);
  return Number.isFinite(v) ? v : 0;
}

export function addMonths(d: Date, months: number): Date {
  const x = new Date(d);
  x.setMonth(x.getMonth() + months);
  return x;
}
