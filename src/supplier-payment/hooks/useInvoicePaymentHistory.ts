import { useEffect, useMemo, useState } from "react";
import type { SupplierAllocation } from "../types/payment";
import type { SupplierPayment } from "../types/payment";
import {
  subscribeInvoiceAllocations,
  subscribePayment,
} from "../services/paymentService";

export type InvoicePaymentHistoryRow = {
  allocationId: string;
  paymentId: string;
  paymentDate: string;
  amount: number;
  currency: string;
  paidVia: string;
  paymentReference: string | null;
  status: SupplierPayment["status"];
};

export function useInvoicePaymentHistory(invoiceId: string | undefined) {
  const [allocations, setAllocations] = useState<SupplierAllocation[]>([]);
  const [paymentsById, setPaymentsById] = useState<Map<string, SupplierPayment>>(
    new Map()
  );
  const [loading, setLoading] = useState(Boolean(invoiceId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!invoiceId) {
      setAllocations([]);
      setPaymentsById(new Map());
      setLoading(false);
      return;
    }

    setLoading(true);
    const paymentUnsubs = new Map<string, () => void>();

    const unsubAlloc = subscribeInvoiceAllocations(
      invoiceId,
      (rows) => {
        setAllocations(rows);
        setError(null);

        const paymentIds = new Set(rows.map((row) => row.paymentId));
        for (const [id, unsub] of paymentUnsubs) {
          if (!paymentIds.has(id)) {
            unsub();
            paymentUnsubs.delete(id);
          }
        }

        for (const paymentId of paymentIds) {
          if (paymentUnsubs.has(paymentId)) continue;
          const unsub = subscribePayment(
            paymentId,
            (payment) => {
              if (!payment) return;
              setPaymentsById((prev) => {
                const next = new Map(prev);
                next.set(paymentId, payment);
                return next;
              });
            },
            () => {}
          );
          paymentUnsubs.set(paymentId, unsub);
        }

        setLoading(false);
      },
      (message) => {
        setError(message);
        setLoading(false);
      }
    );

    return () => {
      unsubAlloc();
      for (const unsub of paymentUnsubs.values()) unsub();
    };
  }, [invoiceId]);

  const history = useMemo((): InvoicePaymentHistoryRow[] => {
    const rows: InvoicePaymentHistoryRow[] = [];
    for (const alloc of allocations) {
      if (alloc.status !== "active") continue;
      const payment = paymentsById.get(alloc.paymentId);
      if (!payment || payment.status !== "active") continue;
      rows.push({
        allocationId: alloc.id,
        paymentId: alloc.paymentId,
        paymentDate: payment.paymentDate,
        amount: alloc.amount,
        currency: alloc.currency,
        paidVia: payment.paidVia,
        paymentReference: payment.paymentReference,
        status: payment.status,
      });
    }
    return rows.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [allocations, paymentsById]);

  return { allocations, history, loading, error };
}
