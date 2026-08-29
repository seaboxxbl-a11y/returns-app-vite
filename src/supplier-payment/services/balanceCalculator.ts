import type { SupplierAdjustment } from "../types/adjustment";
import type { SupplierInvoice } from "../types/invoice";
import type { SupplierAllocation, SupplierPayment } from "../types/payment";
import { roundMoney } from "./invoicePaymentStatus";

export type CurrencyBalanceTotals = {
  currency: string;
  totalInvoices: number;
  totalCreditNotes: number;
  totalGifts: number;
  totalPaid: number;
  totalOutstanding: number;
  unallocatedPayments: number;
};

/** @deprecated Phase 3 single-currency summary — use CurrencyBalanceTotals. */
export type SupplierBalanceTotals = {
  currency: string;
  totalInvoices: number;
  totalCreditNotes: number;
  totalGifts: number;
  outstandingBeforePayments: number;
};

function sumAmounts(items: { amount: number }[]): number {
  return roundMoney(items.reduce((sum, item) => sum + item.amount, 0));
}

export function computeCurrencyBalanceTotals(
  currency: string,
  invoices: SupplierInvoice[],
  adjustments: SupplierAdjustment[],
  payments: SupplierPayment[],
  allocations: SupplierAllocation[]
): CurrencyBalanceTotals {
  const activeInvoices = invoices.filter(
    (row) => row.isActive && row.currency === currency
  );
  const activeAdjustments = adjustments.filter(
    (row) => row.isActive && row.currency === currency
  );
  const activePayments = payments.filter(
    (row) => row.status === "active" && row.currency === currency
  );
  const activeAllocations = allocations.filter(
    (row) => row.status === "active" && row.currency === currency
  );

  const totalInvoices = sumAmounts(activeInvoices);
  const totalCreditNotes = sumAmounts(
    activeAdjustments.filter((row) => row.type === "credit_note")
  );
  const totalGifts = sumAmounts(
    activeAdjustments.filter((row) => row.type === "gift")
  );
  const totalPaid = sumAmounts(activeAllocations);
  const totalOutstanding = roundMoney(
    totalInvoices - totalCreditNotes - totalGifts - totalPaid
  );
  const paymentTotal = sumAmounts(activePayments);
  const unallocatedPayments = roundMoney(paymentTotal - totalPaid);

  return {
    currency,
    totalInvoices,
    totalCreditNotes,
    totalGifts,
    totalPaid,
    totalOutstanding,
    unallocatedPayments,
  };
}

export function collectSupplierCurrencies(
  invoices: SupplierInvoice[],
  adjustments: SupplierAdjustment[],
  payments: SupplierPayment[]
): string[] {
  const set = new Set<string>();
  for (const row of invoices) {
    if (row.isActive) set.add(row.currency);
  }
  for (const row of adjustments) {
    if (row.isActive) set.add(row.currency);
  }
  for (const row of payments) {
    if (row.status === "active") set.add(row.currency);
  }
  return Array.from(set).sort();
}

export function computeSupplierBalancesByCurrency(
  invoices: SupplierInvoice[],
  adjustments: SupplierAdjustment[],
  payments: SupplierPayment[],
  allocations: SupplierAllocation[]
): CurrencyBalanceTotals[] {
  return collectSupplierCurrencies(invoices, adjustments, payments).map(
    (currency) =>
      computeCurrencyBalanceTotals(
        currency,
        invoices,
        adjustments,
        payments,
        allocations
      )
  );
}

/** Phase 3 helper — outstanding before payments in one currency. */
export function computeSupplierBalanceTotals(
  invoices: SupplierInvoice[],
  adjustments: SupplierAdjustment[],
  currency: string
): SupplierBalanceTotals {
  const totals = computeCurrencyBalanceTotals(
    currency,
    invoices,
    adjustments,
    [],
    []
  );
  return {
    currency: totals.currency,
    totalInvoices: totals.totalInvoices,
    totalCreditNotes: totals.totalCreditNotes,
    totalGifts: totals.totalGifts,
    outstandingBeforePayments: roundMoney(
      totals.totalInvoices - totals.totalCreditNotes - totals.totalGifts
    ),
  };
}

export function hasForeignCurrencyTransactions(
  invoices: SupplierInvoice[],
  adjustments: SupplierAdjustment[],
  payments: SupplierPayment[],
  primaryCurrency: string
): boolean {
  return (
    invoices.some((row) => row.isActive && row.currency !== primaryCurrency) ||
    adjustments.some((row) => row.isActive && row.currency !== primaryCurrency) ||
    payments.some((row) => row.status === "active" && row.currency !== primaryCurrency)
  );
}
