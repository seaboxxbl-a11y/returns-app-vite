/**
 * Supplier Payment — supplier master data (sp_suppliers).
 */

export const SUPPLIER_CURRENCIES = ["EUR", "USD", "GBP", "MUR"] as const;

export type SupplierCurrency = (typeof SUPPLIER_CURRENCIES)[number];

export type Supplier = {
  id: string;
  name: string;
  code: string | null;
  country: string | null;
  defaultCurrency: SupplierCurrency;
  defaultCreditDays: number | null;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: string;
  updatedBy: string;
};

/** Payload for create / edit forms (excludes audit fields and id). */
export type SupplierFormValues = {
  name: string;
  code: string;
  country: string;
  defaultCurrency: SupplierCurrency;
  defaultCreditDays: string;
  contactName: string;
  email: string;
  phone: string;
  notes: string;
  isActive: boolean;
};

export type SupplierWriteInput = {
  name: string;
  code?: string | null;
  country?: string | null;
  defaultCurrency: SupplierCurrency;
  defaultCreditDays?: number | null;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  isActive: boolean;
};
