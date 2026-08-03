/**
 * Safe document id helpers for Analytics (Sprint A4).
 */

import {
  salesBusinessKeyDocId,
  type SalesBusinessKeyInput,
} from "./salesBusinessKey";

export function toAnalyticsDocId(value: string): string {
  return String(value ?? "")
    .trim()
    .replace(/[\/#?[\]*%]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 700);
}

export function paymentDocId(
  reference: string,
  invoiceNumber: string,
  paymentDate: string,
  amount: string | number
): string {
  const ref = reference.trim();
  if (ref) return toAnalyticsDocId(ref);
  return toAnalyticsDocId(
    `${invoiceNumber}|${paymentDate}|${amount}`
  );
}

export function stockSnapshotDocId(
  date: string,
  warehouse: string,
  productKey: string
): string {
  return toAnalyticsDocId(`${date}|${warehouse}|${productKey}`);
}

/**
 * Stable ax_salesTransactions document id (SHA-256 of business key).
 * Does NOT include rowIndex — same business line always maps to the same id.
 */
export async function salesTxDocId(
  input: SalesBusinessKeyInput
): Promise<string> {
  return salesBusinessKeyDocId(input);
}
