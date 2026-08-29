import type { SupplierCurrency } from "./supplier";

/** Invoice urgency levels (1 = Normal … 4 = Critical). Manually set only. */
export const INVOICE_URGENCY_LEVELS = [1, 2, 3, 4] as const;

export type InvoiceUrgency = (typeof INVOICE_URGENCY_LEVELS)[number];

export type SupplierInvoiceStatus = "open";

export type SupplierInvoice = {
  id: string;
  supplierId: string;
  supplierName: string;
  invoiceNumber: string;
  purchaseOrderNumber: string | null;
  invoiceDate: string;
  amount: number;
  currency: SupplierCurrency;
  creditDays: number | null;
  calculationStartDate: string | null;
  calculatedDueDate: string | null;
  dueDate: string | null;
  urgency: InvoiceUrgency;
  notes: string | null;
  documentFilePath: string | null;
  documentFileUrl: string | null;
  status: SupplierInvoiceStatus;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: string;
  updatedBy: string;
};

export type SupplierInvoiceWriteInput = {
  supplierId: string;
  supplierName: string;
  invoiceNumber: string;
  purchaseOrderNumber?: string | null;
  invoiceDate: string;
  amount: number;
  currency: SupplierCurrency;
  creditDays?: number | null;
  calculationStartDate?: string | null;
  calculatedDueDate?: string | null;
  dueDate?: string | null;
  urgency?: InvoiceUrgency;
  notes?: string | null;
  isActive?: boolean;
};

export type SupplierInvoiceFormValues = {
  invoiceNumber: string;
  purchaseOrderNumber: string;
  invoiceDate: string;
  amount: string;
  currency: SupplierCurrency;
  creditDays: string;
  calculationStartDate: string;
  calculatedDueDate: string;
  dueDate: string;
  urgency: InvoiceUrgency;
  notes: string;
  isActive: boolean;
};
