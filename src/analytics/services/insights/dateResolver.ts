/**
 * Date phrase resolution for Insights (Sprint A9).
 * Builds date bounds only — no metric calculations.
 */

import type { ResolvedDateRange } from "../../models/insights/ResolvedFilter";

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function startOfWeek(d: Date): Date {
  const x = new Date(d);
  const day = x.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  x.setDate(x.getDate() + diff);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function resolveDateFromQuestion(
  question: string,
  now = new Date()
): ResolvedDateRange {
  const q = question.toLowerCase();
  const today = iso(now);

  const yearMatch = q.match(/\b(20\d{2})\b/g);
  if (q.includes("this year") || q.includes("ytd")) {
    return {
      dateFrom: iso(new Date(now.getFullYear(), 0, 1)),
      dateTo: today,
      label: "This Year",
      preset: "year",
    };
  }
  if (q.includes("last year")) {
    const y = now.getFullYear() - 1;
    return {
      dateFrom: iso(new Date(y, 0, 1)),
      dateTo: iso(new Date(y, 11, 31)),
      label: "Last Year",
      preset: "year",
    };
  }
  if (q.includes("this month")) {
    return {
      dateFrom: iso(new Date(now.getFullYear(), now.getMonth(), 1)),
      dateTo: today,
      label: "This Month",
      preset: "month",
    };
  }
  if (q.includes("last month")) {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return {
      dateFrom: iso(start),
      dateTo: iso(end),
      label: "Last Month",
      preset: "month",
    };
  }
  if (q.includes("this week")) {
    return {
      dateFrom: iso(startOfWeek(now)),
      dateTo: today,
      label: "This Week",
      preset: "week",
    };
  }
  if (q.includes("last week")) {
    const end = startOfWeek(now);
    end.setDate(end.getDate() - 1);
    return {
      dateFrom: iso(startOfWeek(end)),
      dateTo: iso(end),
      label: "Last Week",
      preset: "week",
    };
  }
  if (q.includes("this quarter")) {
    const m = Math.floor(now.getMonth() / 3) * 3;
    return {
      dateFrom: iso(new Date(now.getFullYear(), m, 1)),
      dateTo: today,
      label: "This Quarter",
      preset: "quarter",
    };
  }
  if (q.includes("last quarter")) {
    const m = Math.floor(now.getMonth() / 3) * 3 - 3;
    const start = new Date(now.getFullYear(), m, 1);
    const end = new Date(now.getFullYear(), m + 3, 0);
    return {
      dateFrom: iso(start),
      dateTo: iso(end),
      label: "Last Quarter",
      preset: "quarter",
    };
  }

  // Single calendar year mentioned (not comparison)
  if (yearMatch && yearMatch.length === 1 && !q.includes(" vs ") && !q.includes("versus")) {
    const y = Number(yearMatch[0]);
    return {
      dateFrom: iso(new Date(y, 0, 1)),
      dateTo: iso(new Date(y, 11, 31)),
      label: String(y),
      preset: "year",
    };
  }

  // Default: this month
  return {
    dateFrom: iso(new Date(now.getFullYear(), now.getMonth(), 1)),
    dateTo: today,
    label: "This Month",
    preset: "month",
  };
}

export function extractCompareYears(question: string): [number, number] | null {
  const q = question.toLowerCase();
  const years = (q.match(/\b(20\d{2})\b/g) || []).map(Number);
  if (years.length >= 2) return [years[0], years[1]];
  const vs = q.match(/compare\s+(20\d{2})\s+vs\.?\s+(20\d{2})/);
  if (vs) return [Number(vs[1]), Number(vs[2])];
  return null;
}
