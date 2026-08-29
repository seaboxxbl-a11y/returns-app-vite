import type { SupplierAllocation } from "../types/payment";
import type { SupplierInvoicePaymentStatus } from "../types";

export type InvoicePaymentSummary = {
  invoiceId: string;
  originalAmount: number;
  totalPaid: number;
  remaining: number;
  status: SupplierInvoicePaymentStatus;
};

const EPS = 0.009;

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Sum active allocations linked to non-void payments for one invoice. */
export function computeInvoicePaidTotal(
  invoiceId: string,
  allocations: SupplierAllocation[]
): number {
  return roundMoney(
    allocations
      .filter((row) => row.invoiceId === invoiceId && row.status === "active")
      .reduce((sum, row) => sum + row.amount, 0)
  );
}

export function computeInvoicePaymentSummary(
  invoiceId: string,
  originalAmount: number,
  allocations: SupplierAllocation[]
): InvoicePaymentSummary {
  const totalPaid = computeInvoicePaidTotal(invoiceId, allocations);
  const remaining = roundMoney(Math.max(0, originalAmount - totalPaid));

  let status: SupplierInvoicePaymentStatus = "NOT_PAID";
  if (totalPaid <= EPS) {
    status = "NOT_PAID";
  } else if (remaining <= EPS) {
    status = "PAID";
  } else {
    status = "PARTIALLY_PAID";
  }

  return {
    invoiceId,
    originalAmount: roundMoney(originalAmount),
    totalPaid,
    remaining,
    status,
  };
}

export function invoicePaymentStatusLabelKey(
  status: SupplierInvoicePaymentStatus
): string {
  switch (status) {
    case "PAID":
      return "supplierPayment.payments.invoiceStatus.paid";
    case "PARTIALLY_PAID":
      return "supplierPayment.payments.invoiceStatus.partiallyPaid";
    default:
      return "supplierPayment.payments.invoiceStatus.notPaid";
  }
}
