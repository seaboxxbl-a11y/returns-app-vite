import { useEffect, useState } from "react";
import type { SupplierPaymentDocument } from "../types/remittance";
import { subscribePaymentRemittances } from "../services/remittanceService";

export function usePaymentRemittances(paymentId: string | undefined) {
  const [documents, setDocuments] = useState<SupplierPaymentDocument[]>([]);
  const [loading, setLoading] = useState(Boolean(paymentId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!paymentId) {
      setDocuments([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribePaymentRemittances(
      paymentId,
      (rows) => {
        setDocuments(rows);
        setError(null);
        setLoading(false);
      },
      (message) => {
        setError(message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [paymentId]);

  return { documents, loading, error };
}
