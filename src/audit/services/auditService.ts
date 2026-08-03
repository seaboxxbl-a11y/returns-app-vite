/**
 * AuditService — central activity API (Sprint A12 / Firestore Phase).
 *
 * Activity → AuditService → Firestore `auditTrail` → Timeline Builder → Audit UI
 * localStorage kept as offline cache only.
 */

import { auth } from "../../firebase/firebaseConfig";
import {
  resolveUserDisplayName,
} from "../../platform/services/userDisplayName";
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
} from "./auditStore";
import { writeAuditToFirestore } from "./firestoreAuditTrail";
import { publishAuditEvent, subscribeAuditEvents } from "./realtimeBus";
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
  const id = input.id ?? uid("aud");
  const timestamp = input.timestamp ?? new Date().toISOString();
  const event: AuditEvent = {
    ...input,
    id,
    timestamp,
  };

  // Offline-first cache
  appendStoredAuditEvent(event);
  publishAuditEvent(event);

  const actionLabel =
    typeof input.metadata?.actionLabel === "string"
      ? input.metadata.actionLabel
      : input.summary || input.action;

  void (async () => {
    try {
      let performedBy = await resolveUserDisplayName(input.user);
      if (!performedBy || performedBy.includes("@")) {
        performedBy = "Unknown User";
      }
      await writeAuditToFirestore({
        id,
        action: String(actionLabel),
        module: input.module,
        description: input.summary || String(actionLabel),
        performedBy,
        performedByUid: auth.currentUser?.uid || "",
        createdAt: timestamp,
        entityType: input.entity,
        entityId: input.entityId,
        before: input.oldValue ?? null,
        after: input.newValue ?? null,
        entityLabel: input.entityLabel,
        auditAction: input.action,
        metadata: input.metadata ?? {},
      });
    } catch (err) {
      console.warn(
        "recordAuditEvent: Firestore write failed — offline cache retained",
        err
      );
    }
  })();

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

/** @deprecated Demo data removed — clears the trail instead of reseeding. */
export function resetAuditDemoData(): void {
  clearStoredAuditEvents();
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
