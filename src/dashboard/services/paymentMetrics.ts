/**
 * Pure payment metrics from already-loaded payment docs (Sprint C4).
 * No Firestore writes. No payment business logic.
 */

import {
  isSameLocalDay,
  toMillis,
} from "./dashboardDateUtils";

export type PaymentDoc = Record<string, unknown> & { id: string };

function isChequePending(status: string): boolean {
  const s = status.toLowerCase();
  return (
    s !== "approved" &&
    s !== "rejected" &&
    s !== "closed" &&
    !s.startsWith("closed")
  );
}

export function computePaymentMetrics(
  payments: PaymentDoc[],
  now = new Date()
): {
  paymentsToday: number;
  cashToday: number;
  chequePending: number;
  cashTotal: number;
  bankTransferTotal: number;
  rejectedCheques: PaymentDoc[];
} {
  let paymentsToday = 0;
  let cashToday = 0;
  let chequePending = 0;
  let cashTotal = 0;
  let bankTransferTotal = 0;
  const rejectedCheques: PaymentDoc[] = [];

  for (const p of payments) {
    const type = String(p.paymentType ?? "").trim().toLowerCase();
    const status = String(p.status ?? "").trim();
    const createdMs = toMillis(p.createdAt);
    const amount =
      typeof p.amount === "number"
        ? p.amount
        : typeof p.amount === "string"
          ? Number(p.amount) || 0
          : 0;

    if (isSameLocalDay(createdMs, now)) {
      paymentsToday += 1;
      if (type === "cash") cashToday += amount || 1;
    }

    if (type === "cash") cashTotal += amount || 0;
    if (type === "bank transfer" || type === "bank_transfer" || type === "transfer") {
      bankTransferTotal += amount || 0;
    }

    if (type === "cheque" && isChequePending(status)) {
      chequePending += 1;
    }
    if (type === "cheque" && status.toLowerCase() === "rejected") {
      rejectedCheques.push(p);
    }
  }

  return {
    paymentsToday,
    cashToday,
    chequePending,
    cashTotal,
    bankTransferTotal,
    rejectedCheques,
  };
}
