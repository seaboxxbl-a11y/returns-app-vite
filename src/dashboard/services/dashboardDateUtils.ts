/**
 * Pure date helpers for dashboard aggregation (Sprint C4).
 */

export function startOfLocalDay(d = new Date()): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function toMillis(val: unknown): number {
  if (val == null) return 0;
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (val instanceof Date) return val.getTime();
  if (typeof val === "string") {
    const t = Date.parse(val);
    return Number.isFinite(t) ? t : 0;
  }
  const v = val as { seconds?: number; toDate?: () => Date };
  if (typeof v.toDate === "function") {
    try {
      return v.toDate().getTime();
    } catch {
      return 0;
    }
  }
  if (typeof v.seconds === "number") return v.seconds * 1000;
  return 0;
}

export function isSameLocalDay(ms: number, now = new Date()): boolean {
  if (!ms) return false;
  return localDateKey(new Date(ms)) === localDateKey(now);
}

export function lastNDateKeys(n: number, now = new Date()): string[] {
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    keys.push(localDateKey(d));
  }
  return keys;
}

export function shortLabel(dateKey: string): string {
  const [, m, d] = dateKey.split("-");
  return `${d}/${m}`;
}
