import { INVOICE_URGENCY_LEVELS, type InvoiceUrgency } from "../types/invoice";

const URGENCY_LABEL_SLUG: Record<InvoiceUrgency, string> = {
  1: "normal",
  2: "attention",
  3: "urgent",
  4: "critical",
};

/** Map stored values to the 4-level model (legacy level 5 → Critical). */
export function normalizeInvoiceUrgency(value: unknown): InvoiceUrgency {
  const n = typeof value === "number" ? value : Number(value);
  if (n === 5) return 4;
  if ((INVOICE_URGENCY_LEVELS as readonly number[]).includes(n)) {
    return n as InvoiceUrgency;
  }
  return 1;
}

export function urgencyLabelKey(level: InvoiceUrgency): string {
  return `supplierPayment.transactions.urgency.${URGENCY_LABEL_SLUG[level]}`;
}

export function urgencyAccentClass(level: InvoiceUrgency): string {
  if (level >= 4) return "critical";
  if (level >= 3) return "urgent";
  if (level >= 2) return "attention";
  return "normal";
}
