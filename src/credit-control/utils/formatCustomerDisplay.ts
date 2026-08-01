/**
 * Display helpers for Credit Control Customers (read-only UI).
 */

export function formatCustomerLastUpdated(
  value: string | number | null | undefined
): string {
  if (value == null || value === "") return "—";
  if (typeof value === "number") {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  const asNum = Number(value);
  if (!Number.isNaN(asNum) && /^\d+$/.test(value.trim())) {
    return formatCustomerLastUpdated(asNum);
  }
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return value;
}

export function formatCustomerFieldValue(value: unknown): string {
  if (value == null) return "—";
  if (typeof value === "string") return value || "—";
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
