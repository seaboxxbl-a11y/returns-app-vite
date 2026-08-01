/**
 * Credit Note Engine (Sprint A5).
 * V* = sales (positive). R* = returns / credit notes (negative).
 * All dashboards must rely on this — never re-check prefixes themselves.
 */

export type DocumentKind = "sale" | "creditNote" | "other";

export function classifyInvoiceNumber(
  invoiceNumber: string | null | undefined
): DocumentKind {
  const raw = String(invoiceNumber ?? "").trim().toUpperCase();
  if (!raw) return "other";
  if (raw.startsWith("V")) return "sale";
  if (raw.startsWith("R")) return "creditNote";
  return "other";
}

export function documentSign(kind: DocumentKind): 1 | -1 {
  return kind === "creditNote" ? -1 : 1;
}

export function signAmount(
  invoiceNumber: string | null | undefined,
  amount: number
): { kind: DocumentKind; sign: 1 | -1; signed: number; raw: number } {
  const kind = classifyInvoiceNumber(invoiceNumber);
  const sign = documentSign(kind);
  const raw = Number.isFinite(amount) ? amount : 0;
  // Credit notes: always negative contribution even if source amount is positive
  const signed = kind === "creditNote" ? -Math.abs(raw) : raw * (sign === -1 ? -1 : 1);
  return { kind, sign: kind === "creditNote" ? -1 : 1, signed, raw };
}

export function applyCreditNoteToMeasures(
  invoiceNumber: string | null | undefined,
  measures: {
    amount?: number;
    margin?: number;
    quantity?: number;
    cases?: number;
    bottles?: number;
  }
): {
  kind: DocumentKind;
  sign: 1 | -1;
  amount: number;
  margin: number;
  quantity: number;
  cases: number;
  bottles: number;
  rawAmount: number;
  rawMargin: number;
  rawQuantity: number;
  rawCases: number;
  rawBottles: number;
} {
  const kind = classifyInvoiceNumber(invoiceNumber);
  const sign = documentSign(kind);
  const scale = (n: number | undefined) => {
    const raw = Number.isFinite(n) ? Number(n) : 0;
    if (kind === "creditNote") return { raw, signed: -Math.abs(raw) };
    return { raw, signed: raw };
  };
  const amount = scale(measures.amount);
  const margin = scale(measures.margin);
  const quantity = scale(measures.quantity);
  const cases = scale(measures.cases);
  const bottles = scale(measures.bottles);
  return {
    kind,
    sign,
    amount: amount.signed,
    margin: margin.signed,
    quantity: quantity.signed,
    cases: cases.signed,
    bottles: bottles.signed,
    rawAmount: amount.raw,
    rawMargin: margin.raw,
    rawQuantity: quantity.raw,
    rawCases: cases.raw,
    rawBottles: bottles.raw,
  };
}

export function isCreditNote(invoiceNumber: string | null | undefined): boolean {
  return classifyInvoiceNumber(invoiceNumber) === "creditNote";
}

export function isSaleInvoice(invoiceNumber: string | null | undefined): boolean {
  return classifyInvoiceNumber(invoiceNumber) === "sale";
}
