import type { SupplierAdjustment } from "../types/adjustment";
import type { SupplierInvoice } from "../types/invoice";
import type { SupplierAllocation, SupplierPayment } from "../types/payment";
import type { SupplierTransactionRow } from "../types/transaction";
import {
  computeInvoicePaymentSummary,
  invoicePaymentStatusLabelKey,
} from "./invoicePaymentStatus";

export function buildSupplierTransactionRows(
  invoices: SupplierInvoice[],
  adjustments: SupplierAdjustment[],
  payments: SupplierPayment[] = [],
  allocations: SupplierAllocation[] = []
): SupplierTransactionRow[] {
  const invoiceRows: SupplierTransactionRow[] = invoices.map((row) => {
    const summary = computeInvoicePaymentSummary(row.id, row.amount, allocations);
    return {
      id: row.id,
      kind: "invoice",
      date: row.invoiceDate,
      reference: row.invoiceNumber,
      amount: row.amount,
      currency: row.currency,
      dueDate: row.dueDate,
      urgency: row.urgency,
      balanceImpact: row.isActive ? row.amount : 0,
      isActive: row.isActive,
      detailHref: `/supplier-payment/invoices/${row.id}`,
      paymentStatus: summary.status,
    };
  });

  const adjustmentRows: SupplierTransactionRow[] = adjustments.map((row) => ({
    id: row.id,
    kind: row.type,
    date: row.date,
    reference: row.referenceNumber ?? (row.type === "gift" ? "Gift" : "Credit Note"),
    amount: row.amount,
    currency: row.currency,
    dueDate: null,
    urgency: null,
    balanceImpact: row.isActive ? -row.amount : 0,
    isActive: row.isActive,
    detailHref: `/supplier-payment/suppliers/${row.supplierId}`,
  }));

  const paymentRows: SupplierTransactionRow[] = payments.map((row) => ({
    id: row.id,
    kind: "payment",
    date: row.paymentDate,
    reference: row.paymentReference ?? row.paidVia,
    amount: row.amount,
    currency: row.currency,
    dueDate: null,
    urgency: null,
    balanceImpact: row.status === "active" ? -row.allocatedAmount : 0,
    isActive: row.status === "active",
    detailHref: `/supplier-payment/payments/${row.id}`,
  }));

  return [...invoiceRows, ...adjustmentRows, ...paymentRows].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
}

export { invoicePaymentStatusLabelKey };
