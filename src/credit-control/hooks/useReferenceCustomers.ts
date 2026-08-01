/**
 * Load cc_referenceCustomers once and keep them in memory for browse/filter.
 * READ ONLY — no Firestore writes.
 */

import { useEffect, useState } from "react";
import { listCustomers } from "../services/customerService";
import type { ReferenceCustomer } from "../types";

type State = {
  customers: ReferenceCustomer[];
  loading: boolean;
  error: string | null;
};

/**
 * Single getDocs for the session of this hook instance.
 * Callers filter/sort/paginate in memory.
 */
export function useReferenceCustomers(): State & { reload: () => void } {
  const [customers, setCustomers] = useState<ReferenceCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const rows = await listCustomers();
        if (!cancelled) setCustomers(rows);
      } catch (e) {
        if (!cancelled) {
          setCustomers([]);
          setError(
            e instanceof Error ? e.message : "Failed to load customers."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  return {
    customers,
    loading,
    error,
    reload: () => setTick((n) => n + 1),
  };
}
