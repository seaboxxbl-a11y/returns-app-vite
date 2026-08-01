/**
 * AuditService — central activity API (Sprint A12).
 *
 * Activity → AuditService → Timeline Builder → Audit UI
 */

import type {
  AuditEvent,
  AuditFilters,
  AuditQueryResult,
  AuditRealtimeListener,
  AuditTimeline,
  AuditTimelineKind,
  AuditUnsubscribe,
} from "../models/AuditTypes";
import { resolveAuditDateRange, uid } from "../utils/dateRange";
import { eventMatchesSearch } from "../utils/labels";
import {
  appendStoredAuditEvent,
  clearStoredAuditEvents,
  listStoredAuditEvents,
  replaceStoredAuditEvents,
} from "./auditStore";
import { publishAuditEvent, subscribeAuditEvents } from "./realtimeBus";
import { buildSeedAuditEvents } from "./seedEvents";
import { buildAuditTimeline } from "./timelineBuilder";

export type RecordAuditInput = Omit<AuditEvent, "id" | "timestamp"> & {
  id?: string;
  timestamp?: string;
};

function applyFilters(events: AuditEvent[], filters: AuditFilters): AuditEvent[] {
  const range = resolveAuditDateRange(filters);
  return events.filter((e) => {
    if (range.from && e.timestamp < range.from) return false;
    if (range.to && e.timestamp > range.to) return false;
    if (filters.user && e.user.toLowerCase() !== filters.user.toLowerCase()) {
      return false;
    }
    if (filters.module && e.module !== filters.module) return false;
    if (filters.action && e.action !== filters.action) return false;
    if (filters.entity && e.entity !== filters.entity) return false;
    if (
      filters.entityId &&
      e.entityId.toLowerCase() !== filters.entityId.toLowerCase()
    ) {
      return false;
    }
    if (filters.searchText && !eventMatchesSearch(e, filters.searchText)) {
      return false;
    }
    return true;
  });
}

export function queryAuditEvents(filters: AuditFilters = {}): AuditQueryResult {
  const started = performance.now();
  const all = listStoredAuditEvents();
  const events = applyFilters(all, filters).sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp)
  );
  return {
    events,
    total: events.length,
    tookMs: Math.round(performance.now() - started),
  };
}

export function recordAuditEvent(input: RecordAuditInput): AuditEvent {
  const event: AuditEvent = {
    ...input,
    id: input.id ?? uid("aud"),
    timestamp: input.timestamp ?? new Date().toISOString(),
  };
  appendStoredAuditEvent(event);
  publishAuditEvent(event);
  return event;
}

export function getAuditTimeline(input: {
  kind: AuditTimelineKind;
  subjectId: string;
  subjectLabel?: string;
  filters?: AuditFilters;
}): AuditTimeline {
  const filters = input.filters ?? { preset: "all" };
  const range = resolveAuditDateRange(filters);
  const { events } = queryAuditEvents(filters);
  return buildAuditTimeline({
    events,
    kind: input.kind,
    subjectId: input.subjectId,
    subjectLabel: input.subjectLabel,
    from: range.from,
    to: range.to,
  });
}

export function listAuditUsers(): string[] {
  return Array.from(new Set(listStoredAuditEvents().map((e) => e.user))).sort();
}

export function resetAuditDemoData(): void {
  replaceStoredAuditEvents(buildSeedAuditEvents());
}

export function clearAuditTrail(): void {
  clearStoredAuditEvents();
}

export function subscribeToAuditTrail(
  listener: AuditRealtimeListener
): AuditUnsubscribe {
  return subscribeAuditEvents(listener);
}

export const AuditService = {
  query: queryAuditEvents,
  record: recordAuditEvent,
  timeline: getAuditTimeline,
  listUsers: listAuditUsers,
  resetDemo: resetAuditDemoData,
  clear: clearAuditTrail,
  subscribe: subscribeToAuditTrail,
};
