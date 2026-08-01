/**
 * Load one Customer Account (reference + invoices) — read-only.
 */

import { useEffect, useState } from "react";
import {
  loadCustomerAccount,
  type CustomerAccountData,
} from "../services/customerAccountService";

type State = {
  data: CustomerAccountData | null;
  loading: boolean;
  error: string | null;
};

export function useCustomerAccount(customerId: string): State {
  const [data, setData] = useState<CustomerAccountData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!customerId) {
      setLoading(false);
      setError("Missing customer id.");
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const result = await loadCustomerAccount(customerId);
        if (cancelled) return;
        if (!result) {
          setData(null);
          setError("Customer not found.");
          return;
        }
        setData(result);
      } catch (e) {
        if (!cancelled) {
          setData(null);
          setError(
            e instanceof Error ? e.message : "Failed to load customer account."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  return { data, loading, error };
}
