/** YYYY-MM-DD folder segment for Storage under `deliveries/completed/`. */

type DeliveryLike = {
  invoiceDate?: unknown;
  createdAt?: unknown;
};

function formatYyyyMmDd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toJsDate(val: unknown): Date | null {
  if (val == null) return null;
  if (val instanceof Date && !isNaN(val.getTime())) return val;
  const v = val as { toDate?: () => Date; seconds?: number };
  if (typeof v.toDate === "function") {
    const d = v.toDate();
    return d instanceof Date && !isNaN(d.getTime()) ? d : null;
  }
  if (typeof v.seconds === "number") {
    const d = new Date(v.seconds * 1000);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      const d = new Date(`${val}T12:00:00`);
      return isNaN(d.getTime()) ? null : d;
    }
    const parsed = Date.parse(val);
    if (!isNaN(parsed)) return new Date(parsed);
  }
  return null;
}

/**
 * Invoice date folder for completed PDFs. Missing data → `unknown`.
 */
export function formatInvoiceDateFolder(d: DeliveryLike): string {
  const fromInv = toJsDate(d.invoiceDate);
  if (fromInv) return formatYyyyMmDd(fromInv);
  const fromCreated = toJsDate(d.createdAt);
  if (fromCreated) return formatYyyyMmDd(fromCreated);
  return "unknown";
}
