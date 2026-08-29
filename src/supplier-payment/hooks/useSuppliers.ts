import { useEffect, useState } from "react";
import type { Supplier } from "../types/supplier";
import { subscribeSuppliers } from "../services/supplierService";

export function useSuppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeSuppliers(
      (rows) => {
        setSuppliers(rows);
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

  return { suppliers, loading, error };
}
