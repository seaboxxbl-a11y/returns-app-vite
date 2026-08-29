/**
 * Due-date calculation for supplier invoices.
 *
 * Credit days are added to the user-selected calculation start date.
 * The invoice date is never assumed as the calculation start date.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return (
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  );
}

export function parseIsoDate(value: string): Date | null {
  if (!isValidIsoDate(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Add calendar days to an ISO date (YYYY-MM-DD). */
export function addCalendarDays(isoDate: string, days: number): string | null {
  if (!isValidIsoDate(isoDate)) return null;
  if (!Number.isFinite(days) || days < 0) return null;
  const base = parseIsoDate(isoDate);
  if (!base) return null;
  base.setDate(base.getDate() + days);
  return formatIsoDate(base);
}

/**
 * Calculate due date from explicit calculation start date + credit days.
 * Returns null when inputs are incomplete or invalid.
 */
export function calculateDueDateFromCreditTerms(
  calculationStartDate: string | null | undefined,
  creditDays: number | null | undefined
): string | null {
  if (!calculationStartDate || creditDays == null) return null;
  if (!Number.isFinite(creditDays) || creditDays < 0) return null;
  return addCalendarDays(calculationStartDate, creditDays);
}

export function formatDisplayDate(isoDate: string | null | undefined): string {
  if (!isoDate || !isValidIsoDate(isoDate)) return "—";
  const dt = parseIsoDate(isoDate);
  if (!dt) return isoDate;
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
