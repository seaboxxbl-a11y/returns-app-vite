/**
 * Full-text audit search helpers (Sprint A12).
 */

import type { AuditEvent } from "../models/AuditTypes";

function norm(s: string): string {
  return s.toLowerCase().trim();
}

export function eventMatchesSearch(event: AuditEvent, text: string): boolean {
  const q = norm(text);
  if (!q) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  const hay = norm(
    [
      event.id,
      event.user,
      event.action,
      event.module,
      event.entity,
      event.entityId,
      event.entityLabel ?? "",
      event.summary ?? "",
      JSON.stringify(event.metadata ?? {}),
      JSON.stringify(event.oldValue ?? null),
      JSON.stringify(event.newValue ?? null),
    ].join(" ")
  );
  return tokens.every((t) => hay.includes(t));
}

export const AUDIT_MODULE_LABELS: Record<string, string> = {
  payments: "Payments",
  deliveries: "Deliveries",
  returns: "Returns",
  creditControl: "Credit Control",
  accountant: "Accountant",
  analytics: "Analytics",
  reports: "Reports",
  exports: "Exports",
  search: "Search",
  users: "Users",
  authentication: "Authentication",
  platform: "Platform",
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  create: "Create",
  update: "Update",
  delete: "Delete",
  view: "View",
  export: "Export",
  import: "Import",
  login: "Login",
  logout: "Logout",
  search: "Search",
  assign: "Assign",
  approve: "Approve",
  reject: "Reject",
  print: "Print",
  run: "Run",
  other: "Other",
};
