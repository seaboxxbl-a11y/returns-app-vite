import type { SupplierAdjustmentType } from "./adjustment";
import type { SupplierInvoicePaymentStatus } from "./index";

export type SupplierTransactionKind = "invoice" | SupplierAdjustmentType | "payment";

export type SupplierTransactionRow = {
  id: string;
  kind: SupplierTransactionKind;
  date: string;
  reference: string;
  amount: number;
  currency: string;
  dueDate: string | null;
  urgency: number | null;
  balanceImpact: number;
  isActive: boolean;
  detailHref: string;
  paymentStatus?: SupplierInvoicePaymentStatus;
};
