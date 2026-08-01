/**
 * Notification builder (Sprint A13 / C1).
 * Maps workflow actions + module events → AppNotification drafts.
 * Also builds live notifications from the platform subscriber.
 */

import type {
  AppNotification,
  ModuleEvent,
  NotificationPriority,
  NotificationSource,
  NotificationType,
  WorkflowAction,
  WorkflowRule,
} from "../models/NotificationTypes";
import { uid } from "../utils/filters";

export function buildNotificationFromAction(input: {
  event: ModuleEvent;
  rule: WorkflowRule;
  action: WorkflowAction;
}): AppNotification | null {
  if (input.action.kind === "logOnly") return null;

  const { event, rule, action } = input;
  const entityLabel = event.entityId
    ? `${event.entity ?? "entity"} ${event.entityId}`
    : null;

  const title =
    action.title ||
    event.message ||
    `${rule.name}`;
  const bodyParts = [
    action.body,
    entityLabel,
    event.user ? `by ${event.user}` : null,
  ].filter(Boolean);

  return {
    id: uid("ntf"),
    type: action.notificationType ?? "information",
    source: event.source,
    title,
    body: bodyParts.join(" · ") || rule.description || rule.name,
    status: "unread",
    priority: action.priority ?? rule.priority,
    createdAt: event.timestamp ?? new Date().toISOString(),
    href: action.href ?? null,
    entity: event.entity ?? null,
    entityId: event.entityId ?? null,
    metadata: { ...(event.payload ?? {}), eventType: event.eventType },
    workflowRuleId: rule.id,
  };
}

/** Build a live notification from the C1 subscriber/formatter path. */
export function buildLiveNotification(input: {
  id?: string;
  type: NotificationType;
  source: NotificationSource;
  title: string;
  body: string;
  priority: NotificationPriority;
  createdAt: string;
  href?: string | null;
  entity?: string | null;
  entityId?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
  workflowRuleId?: string | null;
}): AppNotification {
  return {
    id: input.id ?? uid("ntf"),
    type: input.type,
    source: input.source,
    title: input.title,
    body: input.body,
    status: "unread",
    priority: input.priority,
    createdAt: input.createdAt,
    href: input.href ?? null,
    entity: input.entity ?? null,
    entityId: input.entityId ?? null,
    metadata: input.metadata ?? {},
    workflowRuleId: input.workflowRuleId ?? null,
  };
}
