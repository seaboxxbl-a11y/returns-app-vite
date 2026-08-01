/**
 * Comparison run history — localStorage (Sprint A7).
 */

import type { ComparisonHistoryEntry } from "../../models/comparison/ComparisonHistory";
import type { ComparisonRequest } from "../../models/comparison/ComparisonRequest";
import { cloneComparisonRequest } from "./comparisonSerializer";

const STORAGE_KEY = "ax_comparison_history_v1";
const MAX_ENTRIES = 40;

function uid(): string {
  return `hist_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function readAll(): ComparisonHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ComparisonHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(items: ComparisonHistoryEntry[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ENTRIES)));
}

export function listComparisonHistory(): ComparisonHistoryEntry[] {
  return readAll().sort((a, b) => b.ranAt.localeCompare(a.ranAt));
}

export function pushComparisonHistory(input: {
  request: ComparisonRequest;
  usingDemoData?: boolean;
  durationMs?: number;
}): ComparisonHistoryEntry {
  const entry: ComparisonHistoryEntry = {
    id: uid(),
    name: input.request.name || "Comparison run",
    request: cloneComparisonRequest(input.request),
    ranAt: new Date().toISOString(),
    usingDemoData: input.usingDemoData,
    durationMs: input.durationMs,
  };
  writeAll([entry, ...readAll()]);
  return entry;
}

export function clearComparisonHistory(): void {
  writeAll([]);
}
