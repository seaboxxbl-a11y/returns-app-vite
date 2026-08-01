/**
 * Workflow engine (Sprint A13).
 * Evaluates rules against ModuleEvent — no business calculations.
 */

import type {
  ModuleEvent,
  WorkflowAction,
  WorkflowCondition,
  WorkflowRule,
} from "../models/NotificationTypes";
import { DEFAULT_WORKFLOW_RULES } from "./defaultRules";

const RULES_KEY = "sx_notification_workflow_rules_v1";

function readRules(): WorkflowRule[] {
  try {
    const raw = localStorage.getItem(RULES_KEY);
    if (!raw) return DEFAULT_WORKFLOW_RULES.map((r) => ({ ...r }));
    const parsed = JSON.parse(raw) as WorkflowRule[];
    return Array.isArray(parsed) && parsed.length
      ? parsed
      : DEFAULT_WORKFLOW_RULES.map((r) => ({ ...r }));
  } catch {
    return DEFAULT_WORKFLOW_RULES.map((r) => ({ ...r }));
  }
}

function writeRules(rules: WorkflowRule[]): void {
  localStorage.setItem(RULES_KEY, JSON.stringify(rules));
}

export function listWorkflowRules(): WorkflowRule[] {
  return readRules();
}

export function saveWorkflowRules(rules: WorkflowRule[]): void {
  writeRules(rules);
}

export function resetWorkflowRules(): void {
  writeRules(DEFAULT_WORKFLOW_RULES.map((r) => ({ ...r })));
}

export function toggleWorkflowRule(id: string, enabled?: boolean): WorkflowRule | null {
  const rules = readRules();
  const idx = rules.findIndex((r) => r.id === id);
  if (idx < 0) return null;
  rules[idx] = {
    ...rules[idx],
    enabled: enabled ?? !rules[idx].enabled,
  };
  writeRules(rules);
  return rules[idx];
}

function readField(
  event: ModuleEvent,
  field: string
): string | number | boolean | null | undefined {
  if (field === "source") return event.source;
  if (field === "eventType") return event.eventType;
  if (field === "user") return event.user ?? null;
  if (field === "entity") return event.entity ?? null;
  if (field === "entityId") return event.entityId ?? null;
  if (field === "message") return event.message ?? null;
  return event.payload?.[field];
}

function matchCondition(event: ModuleEvent, c: WorkflowCondition): boolean {
  const actual = readField(event, c.field);
  switch (c.op) {
    case "exists":
      return actual != null && actual !== "";
    case "eq":
      return actual === c.value;
    case "neq":
      return actual !== c.value;
    case "contains":
      return String(actual ?? "")
        .toLowerCase()
        .includes(String(c.value ?? "").toLowerCase());
    case "gt":
      return Number(actual) > Number(c.value);
    case "lt":
      return Number(actual) < Number(c.value);
    default:
      return false;
  }
}

export type WorkflowMatch = {
  rule: WorkflowRule;
  actions: WorkflowAction[];
};

/**
 * Returns matching enabled rules for a module event.
 */
export function evaluateWorkflow(event: ModuleEvent): WorkflowMatch[] {
  const rules = readRules().filter(
    (r) =>
      r.enabled &&
      r.source === event.source &&
      r.eventType === event.eventType
  );

  const matches: WorkflowMatch[] = [];
  for (const rule of rules) {
    const ok = rule.conditions.every((c) => matchCondition(event, c));
    if (!ok) continue;
    matches.push({ rule, actions: rule.actions });
  }

  const priorityRank = { urgent: 4, high: 3, normal: 2, low: 1 };
  return matches.sort(
    (a, b) => priorityRank[b.rule.priority] - priorityRank[a.rule.priority]
  );
}
