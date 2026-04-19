/** Normalize Firestore/local role and test membership (case-insensitive). */
export function hasRole(
  user: { role?: string | null } | null | undefined,
  roles: string[]
): boolean {
  const r = String(user?.role ?? "")
    .toLowerCase()
    .trim();
  if (!r) return false;
  return roles.some((x) => x.toLowerCase().trim() === r);
}
