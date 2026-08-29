import type { SupplierCurrency } from "./supplier";

export const PAID_VIA_OPTIONS = [
  "MCB IB",
  "AfrAsia IB",
  "Import Loan",
  "Import Loan - AfrAsia",
  "Other",
] as const;

export type PaidVia = (typeof PAID_VIA_OPTIONS)[number];

export type SupplierPaymentStatus = "active" | "void";

export type SupplierPayment = {
  id: string;
  supplierId: string;
  supplierName: string;
  paymentDate: string;
  amount: number;
  currency: SupplierCurrency;
  paidVia: PaidVia;
  paymentReference: string | null;
  notes: string | null;
  paymentProofFilePath: string | null;
  paymentProofFileUrl: string | null;
  allocatedAmount: number;
  status: SupplierPaymentStatus;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: string;
  updatedBy: string;
};

export type SupplierPaymentWriteInput = {
  supplierId: string;
  supplierName: string;
  paymentDate: string;
  amount: number;
  currency: SupplierCurrency;
  paidVia: PaidVia;
  paymentReference?: string | null;
  notes?: string | null;
};

export type SupplierPaymentFormValues = {
  paymentDate: string;
  amount: string;
  currency: SupplierCurrency;
  paidVia: PaidVia;
  paymentReference: string;
  notes: string;
};

export type SupplierAllocation = {
  id: string;
  paymentId: string;
  supplierId: string;
  invoiceId: string;
  amount: number;
  currency: SupplierCurrency;
  status: SupplierPaymentStatus;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: string;
  updatedBy: string;
};

export type PaymentAllocationInput = {
  invoiceId: string;
  amount: number;
};

export type PaymentAllocationRow = PaymentAllocationInput & {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  originalAmount: number;
  alreadyPaid: number;
  remaining: number;
  currency: SupplierCurrency;
};
