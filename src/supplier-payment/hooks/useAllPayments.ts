import { useEffect, useState } from "react";
import type { SupplierPayment } from "../types/payment";
import { subscribeAllPayments } from "../services/paymentService";

export function useAllPayments() {
  const [payments, setPayments] = useState<SupplierPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeAllPayments(
      (rows) => {
        setPayments(rows);
        setError(null);
        setLoading(false);
      },
      (message) => {
        setError(message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  return { payments, loading, error };
}
