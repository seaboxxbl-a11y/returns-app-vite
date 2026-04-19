import { normalizeRole } from "./userRole";

/** Supermarket lane: `supermarket` or `supermarkets` (case-insensitive, trimmed). */
export function isSupermarketRegion(region: string): boolean {
  const r = (region || "").toLowerCase().trim();
  return r === "supermarket" || r === "supermarkets";
}

/** Full Storage object path for getBytes/ref — never a download URL or bare filename. */
export function resolveDeliveryStoragePath(d: any): string | undefined {
  if (!d) return undefined;
  const raw = typeof d.filePath === "string" ? d.filePath.trim() : "";
  if (
    raw.length > 0 &&
    !/^https?:\/\//i.test(raw) &&
    raw.includes("/")
  ) {
    return raw;
  }
  const r = typeof d.region === "string" ? d.region.trim() : "";
  const f = typeof d.fileName === "string" ? d.fileName.trim() : "";
  if (r && f) {
    return `deliveries/${r}/${f}`;
  }
  return undefined;
}

export function firestoreToMillis(val: unknown): number {
  if (val == null) return 0;
  const v = val as { seconds?: number; toDate?: () => Date };
  if (typeof v.seconds === "number") return v.seconds * 1000;
  if (typeof v.toDate === "function") return v.toDate().getTime();
  if (val instanceof Date) return val.getTime();
  return 0;
}

/** Checkbox / portal: `sendToCIM` (new) or legacy `isCIM`. */
export function deliverySendToCIM(d: any): boolean {
  return d?.sendToCIM === true || d?.isCIM === true;
}

/** Client completion time for analytics (prefer clientSignedAt). */
export function deliverySignedAtMs(d: any): number {
  const ms = firestoreToMillis(d?.clientSignedAt);
  if (ms) return ms;
  return firestoreToMillis(d?.completedAt);
}

export function localDateKeyFromMs(ms: number): string {
  if (!ms) return "";
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Firestore `users` rows with role driver, sorted for dropdowns. */
export function listDriverUsers(users: any[]): any[] {
  return users
    .filter((u) => normalizeRole(u?.role) === "driver")
    .slice()
    .sort((a, b) =>
      String(a.name || a.email || "").localeCompare(
        String(b.name || b.email || ""),
        undefined,
        { sensitivity: "base" }
      )
    );
}

/**
 * Display / legacy backfill: prefer explicit deliveredBy (client-sign driver), then driverName, etc.
 */
export function resolvedDeliveryDriverName(d: any): string {
  const del = String(d.deliveredBy || "").trim();
  if (del) return del;
  const dn = String(d.driverName || "").trim();
  if (dn) return dn;
  const sb = String(d.signedBy || "").trim();
  if (sb) return sb;
  const ops = String(d.opsName || "").trim();
  if (ops) return ops;
  return "Unknown";
}

/**
 * Group analytics by `driverId` (auth uid). Legacy docs without id share a bucket
 * derived from resolved name (best-effort).
 */
export function deliveryDriverGroupId(d: any): string {
  const id = String(d.driverId || "").trim();
  if (id) return id;
  return `_legacy:${resolvedDeliveryDriverName(d)}`;
}

export function deliveryMatchesStaffDriverFilter(
  d: any,
  selectedDriverDocId: string,
  driverUsers: any[]
): boolean {
  if (!selectedDriverDocId.trim()) return true;
  if (String(d.driverId || "") === selectedDriverDocId) return true;
  const drv = driverUsers.find((u) => u.id === selectedDriverDocId);
  if (!drv) return false;
  if (String(d.driverId || "").trim()) return false;
  const legacy = resolvedDeliveryDriverName(d);
  const name = String(drv.name || "").trim();
  const email = String(drv.email || "").toLowerCase().trim();
  if (name && legacy === name) return true;
  if (email && legacy.toLowerCase() === email) return true;
  if (email && String(d.driverName || "").toLowerCase().trim() === email) {
    return true;
  }
  return false;
}
