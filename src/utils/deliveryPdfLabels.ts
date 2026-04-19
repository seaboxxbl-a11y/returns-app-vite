/** Format stored `deliveryDate` (YYYY-MM-DD) for PDF / display. */
export function formatStoredDeliveryDateYmd(ymd: string): string {
  const t = String(ymd ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
    const [y, m, d] = t.split("-");
    return `${d}/${m}/${y}`;
  }
  return t || "—";
}

/** `plannedDeliveryDate` (YYYY-MM-DD) → e.g. "Wednesday 1 April" for UI. */
export function formatPlannedDate(plannedDeliveryDate: string): string {
  const t = String(plannedDeliveryDate ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return t || "—";
  const d = new Date(`${t}T12:00:00`);
  if (Number.isNaN(d.getTime())) return t;
  return d.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
