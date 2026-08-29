import { useEffect, useState } from "react";
import type { SupplierInvoice } from "../types/invoice";
import { subscribeInvoice } from "../services/invoiceService";

export function useInvoice(invoiceId: string | undefined) {
  const [invoice, setInvoice] = useState<SupplierInvoice | null>(null);
  const [loading, setLoading] = useState(Boolean(invoiceId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!invoiceId) {
      setInvoice(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeInvoice(
      invoiceId,
      (row) => {
        setInvoice(row);
        setLoading(false);
        setError(null);
      },
      (message) => {
        setError(message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [invoiceId]);

  return { invoice, loading, error };
}
