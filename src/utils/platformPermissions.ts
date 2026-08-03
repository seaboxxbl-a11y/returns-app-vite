/**
 * Platform-module permissions helper (Analytics, Credit Control, etc.).
 *
 * Returns false when `platformPermissions` is missing.
 * Does NOT replace role / canEdit / legacy checks.
 * Use via hasPlatformPermission() / usePlatformPermissions().can() for UI/nav/routes only.
 */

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
  | "admin";

export type PlatformPermissions = Partial<
  Record<PlatformPermissionName, boolean>
>;

export type UserLikeWithPlatformPermissions = {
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
