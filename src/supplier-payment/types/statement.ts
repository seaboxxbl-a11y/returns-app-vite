/**
 * Supplier Payment — Statement of Account document types.
 */

import type { Supplier } from "./supplier";

export type StatementTransactionKind =
  | "opening"
  | "invoice"
  | "credit_note"
  | "gift"
  | "payment"
  | "closing";

export type StatementLine = {
  date: string;
  kind: StatementTransactionKind;
  typeLabel: string;
  reference: string;
  description: string | null;
  debit: number;
  credit: number;
  balance: number;
};

export type StatementOfAccountData = {
  referenceNumber: string;
  generatedAt: string;
  supplierId: string;
  supplierName: string;
  supplierContactName: string | null;
  supplierEmail: string | null;
  supplierPhone: string | null;
  supplierCountry: string | null;
  fromDate: string;
  toDate: string;
  currency: string;
  openingBalance: number;
  totalInvoices: number;
  totalCreditNotes: number;
  totalGifts: number;
  totalPayments: number;
  closingBalance: number;
  unallocatedPayments: number;
  hasExcludedCurrencies: boolean;
  lines: StatementLine[];
};

export type StatementDocumentRecord = {
  id: string;
  type: "statement_of_account";
  supplierId: string;
  supplierName: string;
  referenceNumber: string;
  fromDate: string;
  toDate: string;
  currency: string;
  filePath: string;
  fileUrl: string;
  generatedAt: string;
  createdBy: string;
};

export type BuildStatementInput = {
  supplier: Supplier;
  fromDate: string;
  toDate: string;
  currency: string;
  invoices: import("./invoice").SupplierInvoice[];
  adjustments: import("./adjustment").SupplierAdjustment[];
  payments: import("./payment").SupplierPayment[];
  allocations: import("./payment").SupplierAllocation[];
};
