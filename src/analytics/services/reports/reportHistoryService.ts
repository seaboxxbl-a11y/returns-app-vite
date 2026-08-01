/**
 * Report history + saved reports — localStorage (Sprint A8).
 * No Firestore in React.
 */

import type { ReportDefinition } from "../../models/reports/ReportDefinition";
import type { SavedReport } from "../../models/reports/SavedReport";
import { cloneReportDefinition } from "./reportSerializer";

const SAVED_KEY = "ax_saved_reports_v1";
const HISTORY_KEY = "ax_report_history_v1";
const MAX_HISTORY = 40;

export type ReportHistoryEntry = {
  id: string;
  name: string;
  definition: ReportDefinition;
  ranAt: string;
  usingDemoData?: boolean;
  durationMs?: number;
};

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function listSavedReports(): SavedReport[] {
  const items = readJson<SavedReport[]>(SAVED_KEY, []);
  return items.sort((a, b) => {
    if (!!b.favourite !== !!a.favourite) return b.favourite ? 1 : -1;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export function saveReport(
  name: string,
  definition: ReportDefinition,
  existingId?: string
): SavedReport {
  const now = new Date().toISOString();
  const items = listSavedReports();
  if (existingId) {
    const idx = items.findIndex((r) => r.id === existingId);
    if (idx >= 0) {
      const updated: SavedReport = {
        ...items[idx],
        name: name.trim() || items[idx].name,
        definition: {
          ...cloneReportDefinition(definition),
          name: name.trim() || definition.name,
        },
        updatedAt: now,
      };
      items[idx] = updated;
      writeJson(SAVED_KEY, items);
      return updated;
    }
  }
  const created: SavedReport = {
    id: uid("rpt"),
    name: name.trim() || definition.name || "Untitled Report",
    definition: {
      ...cloneReportDefinition(definition),
      name: name.trim() || definition.name,
    },
    favourite: false,
    createdAt: now,
    updatedAt: now,
  };
  writeJson(SAVED_KEY, [created, ...items]);
  return created;
}

export function renameSavedReport(id: string, name: string): SavedReport | null {
  const items = listSavedReports();
  const idx = items.findIndex((r) => r.id === id);
  if (idx < 0) return null;
  items[idx] = {
    ...items[idx],
    name: name.trim() || items[idx].name,
    definition: { ...items[idx].definition, name: name.trim() || items[idx].name },
    updatedAt: new Date().toISOString(),
  };
  writeJson(SAVED_KEY, items);
  return items[idx];
}

export function duplicateSavedReport(id: string): SavedReport | null {
  const src = listSavedReports().find((r) => r.id === id);
  if (!src) return null;
  return saveReport(`${src.name} (copy)`, cloneReportDefinition(src.definition));
}

export function deleteSavedReport(id: string): void {
  writeJson(
    SAVED_KEY,
    listSavedReports().filter((r) => r.id !== id)
  );
}

export function toggleFavouriteSavedReport(id: string): SavedReport | null {
  const items = listSavedReports();
  const idx = items.findIndex((r) => r.id === id);
  if (idx < 0) return null;
  items[idx] = {
    ...items[idx],
    favourite: !items[idx].favourite,
    updatedAt: new Date().toISOString(),
  };
  writeJson(SAVED_KEY, items);
  return items[idx];
}

export function listReportHistory(): ReportHistoryEntry[] {
  return readJson<ReportHistoryEntry[]>(HISTORY_KEY, []).sort((a, b) =>
    b.ranAt.localeCompare(a.ranAt)
  );
}

export function pushReportHistory(input: {
  definition: ReportDefinition;
  usingDemoData?: boolean;
  durationMs?: number;
}): ReportHistoryEntry {
  const entry: ReportHistoryEntry = {
    id: uid("rh"),
    name: input.definition.name || "Report run",
    definition: cloneReportDefinition(input.definition),
    ranAt: new Date().toISOString(),
    usingDemoData: input.usingDemoData,
    durationMs: input.durationMs,
  };
  const next = [entry, ...listReportHistory()].slice(0, MAX_HISTORY);
  writeJson(HISTORY_KEY, next);
  return entry;
}

export function clearReportHistory(): void {
  writeJson(HISTORY_KEY, []);
}
