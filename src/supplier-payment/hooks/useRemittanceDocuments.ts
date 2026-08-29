import { useEffect, useState } from "react";
import type { SupplierPaymentDocument } from "../types/remittance";
import { subscribeRemittanceDocuments } from "../services/remittanceService";

export function useRemittanceDocuments() {
  const [documents, setDocuments] = useState<SupplierPaymentDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeRemittanceDocuments(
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
  }, []);

  return { documents, loading, error };
}
