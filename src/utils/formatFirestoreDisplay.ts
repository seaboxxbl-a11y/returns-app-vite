/**
 * Parse Firestore Timestamp-like values (SDK instance or plain `{ seconds }`) and Dates.
 * Returns null when the value is missing or not coercible — avoids treating 0 ms as valid.
 */
export function firestoreLikeToDate(val: unknown): Date | null {
  if (val == null || val === "") return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }
  const o = val as { toDate?: () => Date; seconds?: number };
  if (typeof o.toDate === "function") {
    try {
      const d = o.toDate();
      if (d instanceof Date && !Number.isNaN(d.getTime())) return d;
    } catch {
      /* ignore */
    }
  }
  if (typeof o.seconds === "number") {
    const d = new Date(o.seconds * 1000);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

/**
 * Safe for JSX: always returns a string, never a Firestore object.
 */
export function formatFirestoreDateTime(
  val: unknown,
  options?: { locale?: string; empty?: string }
): string {
  const locale = options?.locale ?? "en-GB";
  const empty = options?.empty ?? "-";
  if (val == null || val === "") return empty;
  if (typeof val === "string") {
    const s = val.trim();
    return s || empty;
  }
  const d = firestoreLikeToDate(val);
  return d ? d.toLocaleString(locale) : empty;
}

export function formatFirestoreTimeOnly(
  val: unknown,
  options?: { locale?: string; empty?: string }
): string {
  const empty = options?.empty ?? "";
  const d = firestoreLikeToDate(val);
  if (!d) return empty;
  return d.toLocaleTimeString(options?.locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** YYYY-MM-DD for forms / table parsing, or "" if not a known planned date. */
export function plannedDeliveryDateToYyyyMmDd(val: unknown): string {
  if (val == null || val === "") return "";
  if (typeof val === "string") {
    const s = val.trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
  }
  const d = firestoreLikeToDate(val);
  if (!d) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
