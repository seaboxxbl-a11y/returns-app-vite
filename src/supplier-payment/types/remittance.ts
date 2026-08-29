/**
 * Supplier Payment — generated document metadata (sp_documents).
 */

export type SupplierPaymentDocumentType =
  | "remittance_advice"
  | "statement_of_account";

export type RemittanceDocument = {
  id: string;
  type: "remittance_advice";
  supplierId: string;
  supplierName: string;
  paymentId: string;
  referenceNumber: string;
  filePath: string;
  fileUrl: string;
  generatedAt: string;
  createdBy: string;
};

export type SupplierPaymentDocument = RemittanceDocument;

export type RemittanceInvoiceLine = {
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  invoiceAmount: number;
  amountAllocated: number;
  remaining: number;
};

export type RemittanceAdviceData = {
  referenceNumber: string;
  generatedAt: string;
  supplierId: string;
  supplierName: string;
  supplierContactName: string | null;
  supplierEmail: string | null;
  supplierPhone: string | null;
  supplierCountry: string | null;
  paymentId: string;
  paymentDate: string;
  paymentReference: string | null;
  paidVia: string;
  currency: string;
  paymentAmount: number;
  allocatedAmount: number;
  unallocatedAmount: number;
  lines: RemittanceInvoiceLine[];
};
