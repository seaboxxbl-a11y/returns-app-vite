import { normalizeRole } from "./userRole";

/**
 * Users without `isActive` / `active` are treated as active (backward compatible).
 * Either field explicitly `false` excludes from dropdowns.
 */
export function isUserActiveForSelection(u: any): boolean {
  if (u?.isActive === false) return false;
  if (u?.active === false) return false;
  return true;
}

/** Sign-in allowed unless `users` doc explicitly sets isActive or active to false. */
export function isUserAllowedToSignIn(
  data: Record<string, unknown> | undefined
): boolean {
  if (!data) return false;
  if (data.isActive === false) return false;
  if (data.active === false) return false;
  return true;
}

export function dedupeUsersByEmail(users: any[]): any[] {
  return users.filter(
    (u, i, arr) =>
      arr.findIndex(
        (x) =>
          String(x?.email || "")
            .toLowerCase()
            .trim() === String(u?.email || "").toLowerCase().trim()
      ) === i
  );
}

/** Staff who can appear in “Prepared by” (ops) — no drivers / superadmin. */
const OPS_PREPARED_ROLES = new Set([
  "admin",
  "manager",
  "editor",
  "viewer",
  "ops",
  "accountant",
]);

export function filterUsersForOpsPreparedBy(users: any[]): any[] {
  const list = users.filter((u) => {
    const r = normalizeRole(u?.role);
    if (!r || r === "driver" || r === "superadmin") return false;
    return OPS_PREPARED_ROLES.has(r);
  });
  return dedupeUsersByEmail(list).filter(isUserActiveForSelection);
}

export function filterUsersForDriverSelect(users: any[]): any[] {
  const list = users.filter((u) => normalizeRole(u?.role) === "driver");
  return dedupeUsersByEmail(list).filter(isUserActiveForSelection);
}
