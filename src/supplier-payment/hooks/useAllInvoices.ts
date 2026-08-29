import { useEffect, useState } from "react";
import type { SupplierInvoice } from "../types/invoice";
import { subscribeAllInvoices } from "../services/invoiceService";

export function useAllInvoices() {
  const [invoices, setInvoices] = useState<SupplierInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribeAllInvoices(
      (rows) => {
        setInvoices(rows);
        setLoading(false);
        setError(null);
      },
      (message) => {
        setError(message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  return { invoices, loading, error };
}
