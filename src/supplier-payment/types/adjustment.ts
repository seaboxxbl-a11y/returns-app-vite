import type { SupplierCurrency } from "./supplier";

export type SupplierAdjustmentType = "credit_note" | "gift";

export type SupplierAdjustment = {
  id: string;
  supplierId: string;
  supplierName: string;
  type: SupplierAdjustmentType;
  referenceNumber: string | null;
  date: string;
  amount: number;
  currency: SupplierCurrency;
  notes: string | null;
  documentFilePath: string | null;
  documentFileUrl: string | null;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: string;
  updatedBy: string;
};

export type SupplierAdjustmentWriteInput = {
  supplierId: string;
  supplierName: string;
  type: SupplierAdjustmentType;
  referenceNumber?: string | null;
  date: string;
  amount: number;
  currency: SupplierCurrency;
  notes?: string | null;
  isActive?: boolean;
};

export type SupplierAdjustmentFormValues = {
  referenceNumber: string;
  date: string;
  amount: string;
  currency: SupplierCurrency;
  notes: string;
  isActive: boolean;
};
