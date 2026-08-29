import { useEffect, useState } from "react";
import type { SupplierAllocation, SupplierPayment } from "../types/payment";
import {
  subscribePayment,
  subscribePaymentAllocations,
} from "../services/paymentService";

export function usePayment(paymentId: string | undefined) {
  const [payment, setPayment] = useState<SupplierPayment | null>(null);
  const [allocations, setAllocations] = useState<SupplierAllocation[]>([]);
  const [loading, setLoading] = useState(Boolean(paymentId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!paymentId) {
      setPayment(null);
      setAllocations([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    let paymentReady = false;
    let allocReady = false;
    const markReady = () => {
      if (paymentReady && allocReady) setLoading(false);
    };

    const unsubPayment = subscribePayment(
      paymentId,
      (row) => {
        setPayment(row);
        paymentReady = true;
        setError(null);
        markReady();
      },
      (message) => {
        setError(message);
        paymentReady = true;
        markReady();
      }
    );

    const unsubAlloc = subscribePaymentAllocations(
      paymentId,
      (rows) => {
        setAllocations(rows);
        allocReady = true;
        setError(null);
        markReady();
      },
      (message) => {
        setError(message);
        allocReady = true;
        markReady();
      }
    );

    return () => {
      unsubPayment();
      unsubAlloc();
    };
  }, [paymentId]);

  return { payment, allocations, loading, error };
}
