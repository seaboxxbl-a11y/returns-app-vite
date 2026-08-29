import type { SupplierAllocation, SupplierPayment } from "../types/payment";
import type { SupplierInvoice } from "../types/invoice";
import type { Supplier } from "../types/supplier";
import type { RemittanceAdviceData, RemittanceInvoiceLine } from "../types/remittance";
import { computeInvoicePaidTotal, roundMoney } from "./invoicePaymentStatus";

export function buildRemittanceAdviceData(
  referenceNumber: string,
  generatedAt: string,
  supplier: Supplier,
  payment: SupplierPayment,
  paymentAllocations: SupplierAllocation[],
  invoicesById: Map<string, SupplierInvoice>,
  allActiveAllocations: SupplierAllocation[]
): RemittanceAdviceData {
  const activePaymentAllocations = paymentAllocations.filter(
    (row) => row.status === "active" && row.paymentId === payment.id
  );

  const lines: RemittanceInvoiceLine[] = activePaymentAllocations.map((alloc) => {
    const invoice = invoicesById.get(alloc.invoiceId);
    const invoiceAmount = invoice?.amount ?? 0;
    const totalPaid = computeInvoicePaidTotal(alloc.invoiceId, allActiveAllocations);
    const remaining = roundMoney(Math.max(0, invoiceAmount - totalPaid));

    return {
      invoiceId: alloc.invoiceId,
      invoiceNumber: invoice?.invoiceNumber ?? alloc.invoiceId,
      invoiceDate: invoice?.invoiceDate ?? "",
      dueDate: invoice?.dueDate ?? null,
      invoiceAmount: roundMoney(invoiceAmount),
      amountAllocated: roundMoney(alloc.amount),
      remaining,
    };
  });

  const allocatedAmount = roundMoney(
    lines.reduce((sum, row) => sum + row.amountAllocated, 0)
  );
  const unallocatedAmount = roundMoney(Math.max(0, payment.amount - allocatedAmount));

  return {
    referenceNumber,
    generatedAt,
    supplierId: supplier.id,
    supplierName: supplier.name,
    supplierContactName: supplier.contactName,
    supplierEmail: supplier.email,
    supplierPhone: supplier.phone,
    supplierCountry: supplier.country,
    paymentId: payment.id,
    paymentDate: payment.paymentDate,
    paymentReference: payment.paymentReference,
    paidVia: payment.paidVia,
    currency: payment.currency,
    paymentAmount: roundMoney(payment.amount),
    allocatedAmount,
    unallocatedAmount,
    lines,
  };
}

export function canGenerateRemittance(
  payment: SupplierPayment | null | undefined,
  allocations: SupplierAllocation[]
): boolean {
  if (!payment || payment.status !== "active") return false;
  return allocations.some(
    (row) => row.status === "active" && row.paymentId === payment.id
  );
}
