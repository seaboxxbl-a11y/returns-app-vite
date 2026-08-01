/**
 * Customer 360 hooks (Sprint A14).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  Customer360Bundle,
  Customer360ListItem,
  CustomerInvoiceRow,
} from "../models/Customer360Types";
import {
  listCustomer360,
  loadCustomer360,
} from "../services/customer360Service";

export function useCustomer360List() {
  const [customers, setCustomers] = useState<Customer360ListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void listCustomer360()
      .then((rows) => {
        if (!cancelled) setCustomers(rows);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { customers, loading, error };
}

export function useCustomer360(customerId: string | null) {
  const [bundle, setBundle] = useState<Customer360Bundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadCustomer360(id);
      setBundle(data);
    } catch (err) {
      setBundle(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!customerId) {
      setBundle(null);
      return;
    }
    void reload(customerId);
  }, [customerId, reload]);

  return { bundle, loading, error, reload };
}

export function useInvoiceHistoryFilter(invoices: CustomerInvoiceRow[]) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [sort, setSort] = useState<"dateDesc" | "dateAsc" | "amountDesc">(
    "dateDesc"
  );

  const filtered = useMemo(() => {
    let rows = [...invoices];
    if (status !== "all") {
      rows = rows.filter((r) => r.status.toLowerCase() === status.toLowerCase());
    }
    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter((r) =>
        `${r.invoiceNumber} ${r.status}`.toLowerCase().includes(q)
      );
    }
    rows.sort((a, b) => {
      if (sort === "amountDesc") return b.amount - a.amount;
      if (sort === "dateAsc") return a.invoiceDate.localeCompare(b.invoiceDate);
      return b.invoiceDate.localeCompare(a.invoiceDate);
    });
    return rows;
  }, [invoices, search, status, sort]);

  return { search, setSearch, status, setStatus, sort, setSort, filtered };
}
