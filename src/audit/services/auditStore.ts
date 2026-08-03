/**
 * Audit persistence — Firestore source of truth + localStorage offline cache.
 * Existing localStorage helpers retained (DO NOT remove).
 */

import type { AuditEvent } from "../models/AuditTypes";

const STORAGE_KEY = "sx_audit_events_v1";
const MAX_EVENTS = 2000;
const DEMO_PURGE_FLAG = "sx_audit_demo_purged_v1";

let memoryCache: AuditEvent[] | null = null;

function readAll(): AuditEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AuditEvent[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(events: AuditEvent[]): void {
  const trimmed = events
    .slice()
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, MAX_EVENTS);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
}

/** One-time purge of legacy demo seed emails from localStorage. */
function purgeLegacyDemoIfNeeded(events: AuditEvent[]): AuditEvent[] {
  try {
    if (localStorage.getItem(DEMO_PURGE_FLAG) === "1") return events;
    const demoEmails = [
      "admin@seaboxx.mu",
      "finance@seaboxx.mu",
      "credit@seaboxx.mu",
      "ops@seaboxx.mu",
      "warehouse@seaboxx.mu",
      "accountant@seaboxx.mu",
      "analyst@seaboxx.mu",
    ];
    const filtered = events.filter(
      (e) => !demoEmails.includes(String(e.user || "").toLowerCase())
    );
    if (filtered.length !== events.length) writeAll(filtered);
    localStorage.setItem(DEMO_PURGE_FLAG, "1");
    return filtered;
  } catch {
    return events;
  }
}

/**
 * Apply remote Firestore snapshot → memory + offline cache.
 */
export function syncAuditEventsFromRemote(events: AuditEvent[]): void {
  const sorted = events
    .slice()
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, MAX_EVENTS);
  memoryCache = sorted;
  writeAll(sorted);
}

export function listStoredAuditEvents(): AuditEvent[] {
  if (memoryCache) return memoryCache;
  const cached = purgeLegacyDemoIfNeeded(readAll());
  memoryCache = cached;
  return cached;
}

export function appendStoredAuditEvent(event: AuditEvent): void {
  const all = listStoredAuditEvents();
  const next = [event, ...all.filter((e) => e.id !== event.id)];
  memoryCache = next.slice(0, MAX_EVENTS);
  writeAll(memoryCache);
}

export function clearStoredAuditEvents(): void {
  memoryCache = [];
  localStorage.removeItem(STORAGE_KEY);
}

export function replaceStoredAuditEvents(events: AuditEvent[]): void {
  memoryCache = events
    .slice()
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, MAX_EVENTS);
  writeAll(memoryCache);
}
