import { useEffect, useState } from "react";
import type { SupplierAllocation } from "../types/payment";
import { subscribeAllAllocations } from "../services/paymentService";

export function useAllAllocations() {
  const [allocations, setAllocations] = useState<SupplierAllocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeAllAllocations(
      (rows) => {
        setAllocations(rows);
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

  return { allocations, loading, error };
}
