/**
 * Recent customers — localStorage only (Sprint 13).
 */

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "cc_recent_customers_v1";
const MAX = 20;

export type RecentCustomer = {
  clientCode: string;
  customerName: string;
  customerDocId: string;
  openedAt: string;
};

function readStore(): RecentCustomer[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentCustomer[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function writeStore(rows: RecentCustomer[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rows.slice(0, MAX)));
}

export function useRecentCustomers() {
  const [recent, setRecent] = useState<RecentCustomer[]>([]);

  useEffect(() => {
    setRecent(readStore());
  }, []);

  const pushRecent = useCallback(
    (entry: Omit<RecentCustomer, "openedAt">) => {
      const next: RecentCustomer = {
        ...entry,
        openedAt: new Date().toISOString(),
      };
      setRecent((prev) => {
        const filtered = prev.filter(
          (r) =>
            r.customerDocId !== next.customerDocId &&
            r.clientCode !== next.clientCode
        );
        const updated = [next, ...filtered].slice(0, MAX);
        writeStore(updated);
        return updated;
      });
    },
    []
  );

  const clearRecent = useCallback(() => {
    writeStore([]);
    setRecent([]);
  }, []);

  return { recent, pushRecent, clearRecent };
}
