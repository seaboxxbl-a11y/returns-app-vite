/**
 * Safe document id helpers for Analytics (Sprint A4).
 */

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

export function salesTxDocId(
  invoiceNumber: string,
  productKey: string,
  rowIndex: number,
  date: string
): string {
  const base = invoiceNumber.trim()
    ? `${invoiceNumber}|${productKey}|${date}|${rowIndex}`
    : `${date}|${productKey}|${rowIndex}`;
  return toAnalyticsDocId(base);
}
