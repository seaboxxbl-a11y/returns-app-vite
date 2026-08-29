/**
 * Platform-module permissions helper (Analytics, Credit Control, etc.).
 *
 * Returns false when `platformPermissions` is missing.
 * Does NOT replace role / canEdit / legacy checks.
 * Use via hasPlatformPermission() / usePlatformPermissions().can() for UI/nav/routes only.
 */

import { isPlatformAdminRole, normalizeRole } from "./userRole";

export type PlatformPermissionName =
  | "dashboard"
  | "analytics"
  | "executiveDashboard"
  | "comparisonStudio"
  | "reportBuilder"
  | "analyticsImport"
  | "creditControl"
  | "creditImport"
  | "accountantWorkbench"
  | "notificationCentre"
  | "auditTrail"
  | "returns"
  | "deliveries"
  | "dedouanement"
  | "payments"
  | "supplierPayment"
  | "admin";

export type PlatformPermissions = Partial<
  Record<PlatformPermissionName, boolean>
>;

export type UserLikeWithPlatformPermissions = {
  role?: string | null;
  platformPermissions?: PlatformPermissions | null;
} | null | undefined;

/**
 * Returns true only when platformPermissions exists and the named flag is true.
 * Returns false if platformPermissions is missing or the flag is not true.
 */
export function hasPlatformPermission(
  user: UserLikeWithPlatformPermissions,
  permissionName: PlatformPermissionName | string
): boolean {
  const perms = user?.platformPermissions;
  if (perms == null || typeof perms !== "object") return false;
  return perms[permissionName as PlatformPermissionName] === true;
}

/**
 * Credit Import — admin/superadmin ONLY (role is final authority).
 * platformPermissions.creditImport is ignored; non-admin roles are always blocked.
 */
export function canAccessCreditImport(
  user: UserLikeWithPlatformPermissions
): boolean {
  return isPlatformAdminRole(normalizeRole(user?.role));
}

/**
 * Sales Import Centre (Analytics) — admin/superadmin ONLY (role is final authority).
 * platformPermissions.analyticsImport is ignored; non-admin roles are always blocked.
 */
export function canAccessAnalyticsImport(
  user: UserLikeWithPlatformPermissions
): boolean {
  return isPlatformAdminRole(normalizeRole(user?.role));
}

/** Resolve a platform permission, including role-aware rules where defined. */
export function resolvePlatformPermission(
  user: UserLikeWithPlatformPermissions,
  permissionName: PlatformPermissionName | string
): boolean {
  if (permissionName === "creditImport") {
    return canAccessCreditImport(user);
  }
  if (permissionName === "analyticsImport") {
    return canAccessAnalyticsImport(user);
  }
  return hasPlatformPermission(user, permissionName);
}
