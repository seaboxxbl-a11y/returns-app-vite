/**
 * Timeline builder (Sprint A12).
 * Presentation mapping only — no business calculations.
 */

import type {
  AuditEvent,
  AuditTimeline,
  AuditTimelineItem,
  AuditTimelineKind,
} from "../models/AuditTypes";
import { AUDIT_ACTION_LABELS, AUDIT_MODULE_LABELS } from "../utils/labels";

function toneFor(event: AuditEvent): AuditTimelineItem["tone"] {
  if (event.action === "delete" || event.action === "reject" || event.action === "logout") {
    return "negative";
  }
  if (
    event.action === "create" ||
    event.action === "approve" ||
    event.action === "login"
  ) {
    return "positive";
  }
  if (event.action === "export" || event.action === "run" || event.action === "search") {
    return "accent";
  }
  return "neutral";
}

export function toTimelineItem(event: AuditEvent): AuditTimelineItem {
  const action = AUDIT_ACTION_LABELS[event.action] ?? event.action;
  const module = AUDIT_MODULE_LABELS[event.module] ?? event.module;
  return {
    event,
    title: event.summary || `${action} · ${event.entityLabel || event.entityId}`,
    description: `${module} · ${event.user} · ${event.entity}/${event.entityId}`,
    tone: toneFor(event),
  };
}

function matchSubject(
  event: AuditEvent,
  kind: AuditTimelineKind,
  subjectId: string
): boolean {
  const id = subjectId.toLowerCase();
  if (kind === "global") return true;

  if (kind === "user") {
    return event.user.toLowerCase() === id || event.entityId.toLowerCase() === id;
  }

  if (kind === "customer") {
    if (event.entity === "customer" && event.entityId.toLowerCase() === id) return true;
    const meta = event.metadata ?? {};
    const cust =
      String(meta.customerId ?? meta.customer ?? event.entityLabel ?? "").toLowerCase();
    return cust.includes(id) || event.entityId.toLowerCase() === id;
  }

  if (kind === "invoice") {
    return (
      (event.entity === "invoice" || event.entity === "creditNote") &&
      event.entityId.toLowerCase() === id
    );
  }

  if (kind === "payment") {
    return event.entity === "payment" && event.entityId.toLowerCase() === id;
  }

  if (kind === "driver") {
    if (event.entity === "driver" && event.entityId.toLowerCase() === id) return true;
    const meta = event.metadata ?? {};
    return (
      String(meta.driverId ?? meta.driver ?? "").toLowerCase().includes(id) ||
      (event.entityLabel ?? "").toLowerCase().includes(id)
    );
  }

  return false;
}

export function buildAuditTimeline(input: {
  events: AuditEvent[];
  kind: AuditTimelineKind;
  subjectId: string;
  subjectLabel?: string;
  from?: string | null;
  to?: string | null;
}): AuditTimeline {
  const filtered = input.events
    .filter((e) => matchSubject(e, input.kind, input.subjectId))
    .filter((e) => !input.from || e.timestamp >= input.from)
    .filter((e) => !input.to || e.timestamp <= input.to)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return {
    kind: input.kind,
    subjectId: input.subjectId,
    subjectLabel: input.subjectLabel || input.subjectId,
    items: filtered.map(toTimelineItem),
    from: input.from ?? null,
    to: input.to ?? null,
  };
}
