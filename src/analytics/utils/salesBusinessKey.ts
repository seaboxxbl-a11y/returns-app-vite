/**
 * Stable sales-line business key for ax_salesTransactions.
 * Used for document IDs and in-file / post-import duplicate detection.
 */

import { sha256HexFromString } from "./hash";

/** Trim, lowercase, collapse whitespace. */
export function normalizeSalesText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/** Prefer YYYY-MM-DD; otherwise normalize as text. */
export function normalizeSalesDate(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  return normalizeSalesText(raw);
}

/** Stable numeric string for amount / quantity. */
export function normalizeSalesNumber(value: unknown): string {
  if (value == null || value === "") return "";
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  const n = Number(String(value).replace(/\s/g, "").replace(",", "."));
  if (Number.isFinite(n)) return String(n);
  return normalizeSalesText(value);
}

export type SalesBusinessKeyInput = {
  invoiceNumber: unknown;
  date: unknown;
  productCode?: unknown;
  productName?: unknown;
  amount: unknown;
  quantity: unknown;
};

/**
 * Canonical business key string (not hashed).
 * productCode if present, otherwise productName.
 */
export function buildSalesBusinessKey(input: SalesBusinessKeyInput): string {
  const invoiceNumber = normalizeSalesText(input.invoiceNumber);
  const date = normalizeSalesDate(input.date);
  const productCode = normalizeSalesText(input.productCode);
  const productName = normalizeSalesText(input.productName);
  const product = productCode || productName;
  const amount = normalizeSalesNumber(input.amount);
  const quantity = normalizeSalesNumber(input.quantity);
  return [invoiceNumber, date, product, amount, quantity].join("|");
}

/** SHA-256 hex of the normalized business key — used as Firestore doc id. */
export async function salesBusinessKeyDocId(
  input: SalesBusinessKeyInput
): Promise<string> {
  const key = buildSalesBusinessKey(input);
  return sha256HexFromString(key);
}
