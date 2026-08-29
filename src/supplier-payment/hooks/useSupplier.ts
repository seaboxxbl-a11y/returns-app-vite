import { useEffect, useState } from "react";
import type { Supplier } from "../types/supplier";
import { subscribeSupplier } from "../services/supplierService";

export function useSupplier(supplierId: string | undefined) {
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(Boolean(supplierId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supplierId) {
      setSupplier(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeSupplier(
      supplierId,
      (row) => {
        setSupplier(row);
        setLoading(false);
        setError(null);
      },
      (message) => {
        setError(message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [supplierId]);

  return { supplier, loading, error };
}
