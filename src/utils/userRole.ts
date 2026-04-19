/** Roles that may open the delivery analytics dashboard (URL + nav). Drivers are excluded. */
export const ALLOWED_DASHBOARD_ROLES = [
  "admin",
  "manager",
  "ops",
  "editor",
  "viewer",
];

/** Normalize Firestore / cache role so comparisons are consistent (case, whitespace). */
export function normalizeRole(raw: unknown): string {
  if (raw == null) return "";
  if (typeof raw !== "string") return "";
  return raw.toLowerCase().trim();
}

/** Read persisted role from localStorage with the same normalization as Firestore. */
export function readStoredRole(): string {
  return normalizeRole(localStorage.getItem("seaboxxUserRole"));
}

/** Assign drivers, approve/reject returns, view collection locations (warehouse / admin). */
export function canManageReturns(role: string): boolean {
  const r = normalizeRole(role);
  return r === "manager" || r === "superadmin" || r === "admin";
}

/** Approve / reject payments — accountant only. */
export function canApprovePayments(role: string): boolean {
  return normalizeRole(role) === "accountant";
}

/** Approve / reject returns — ops_manager only. */
export function canApproveReturns(role: string): boolean {
  return normalizeRole(role) === "ops_manager";
}

export function isMerchandisingRole(role: string): boolean {
  return normalizeRole(role) === "merchandising";
}

export function isCimPortalRole(role: string): boolean {
  return normalizeRole(role) === "cim";
}

/** Delete / archive delivery + storage — admin-level only (not manager). */
export function canDeleteOrArchiveDeliveries(role: string): boolean {
  const r = normalizeRole(role);
  return r === "admin" || r === "superadmin";
}

/** Working-hours + inter-delivery delay analytics on Deliveries tab. */
export function isDeliveryAnalyticsAdmin(role: string): boolean {
  const r = normalizeRole(role);
  return r === "admin" || r === "superadmin";
}

/**
 * Undo / reverse last status change on deliveries or returns.
 * Admin / superadmin / ops_manager: full undo when `actionType` is omitted or `"general"`.
 * Logistics: only `"deliveryAllowed"` (Customs — undo delivery allowed on a bill entry).
 * Drivers: never.
 */
export function canUndoAction(
  role: string,
  actionType?: "general" | "deliveryAllowed"
): boolean {
  const r = normalizeRole(role);
  if (r === "driver") return false;
  if (r === "logistics") {
    return actionType === "deliveryAllowed";
  }
  return r === "admin" || r === "superadmin" || r === "ops_manager";
}
