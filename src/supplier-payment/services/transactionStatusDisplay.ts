import type { SupplierInvoicePaymentStatus } from "../types";
import type { SupplierTransactionRow } from "../types/transaction";
import { invoicePaymentStatusLabelKey } from "./invoicePaymentStatus";

export type TransactionStatusDisplay = {
  kindLabelKey: string;
  valueLabelKey: string;
};

export function transactionStatusDisplay(row: SupplierTransactionRow): TransactionStatusDisplay {
  if (row.kind === "invoice") {
    const paymentStatus: SupplierInvoicePaymentStatus = row.paymentStatus ?? "NOT_PAID";
    return {
      kindLabelKey: "supplierPayment.transactions.statusKinds.paymentStatus",
      valueLabelKey: invoicePaymentStatusLabelKey(paymentStatus),
    };
  }

  if (row.kind === "payment") {
    return {
      kindLabelKey: "supplierPayment.transactions.statusKinds.recordStatus",
      valueLabelKey:
        row.isActive
          ? "supplierPayment.payments.status.recorded"
          : "supplierPayment.payments.status.void",
    };
  }

  return {
    kindLabelKey: "supplierPayment.transactions.statusKinds.recordStatus",
    valueLabelKey: row.isActive
      ? "supplierPayment.transactions.status.activeRecord"
      : "supplierPayment.transactions.status.inactiveRecord",
  };
}
