/**
 * Audit persistence — localStorage only (Sprint A12).
 * No Firestore inside React.
 */

import type { AuditEvent } from "../models/AuditTypes";
import { buildSeedAuditEvents } from "./seedEvents";

const STORAGE_KEY = "sx_audit_events_v1";
const MAX_EVENTS = 2000;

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

export function ensureAuditSeeded(): AuditEvent[] {
  const existing = readAll();
  if (existing.length > 0) return existing;
  const seed = buildSeedAuditEvents();
  writeAll(seed);
  return seed;
}

export function listStoredAuditEvents(): AuditEvent[] {
  return ensureAuditSeeded();
}

export function appendStoredAuditEvent(event: AuditEvent): void {
  const all = listStoredAuditEvents();
  writeAll([event, ...all.filter((e) => e.id !== event.id)]);
}

export function clearStoredAuditEvents(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function replaceStoredAuditEvents(events: AuditEvent[]): void {
  writeAll(events);
}
