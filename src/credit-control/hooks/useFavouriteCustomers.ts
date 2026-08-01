/**
 * Favourite customers hook (Sprint 13).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listFavourites,
  toggleFavourite,
} from "../services/favouriteCustomersService";

export function useFavouriteCustomers() {
  const [codes, setCodes] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const rows = await listFavourites();
        if (!cancelled) {
          setCodes(
            new Set(rows.map((r) => r.clientCode.trim()).filter(Boolean))
          );
        }
      } catch (e) {
        if (!cancelled) {
          setCodes(new Set());
          setError(
            e instanceof Error ? e.message : "Failed to load favourites."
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

  const isFavourite = useCallback(
    (clientCode: string) => codes.has(clientCode.trim()),
    [codes]
  );

  const toggle = useCallback(
    async (clientCode: string) => {
      const code = clientCode.trim();
      if (!code) return;
      const was = codes.has(code);
      setCodes((prev) => {
        const next = new Set(prev);
        if (was) next.delete(code);
        else next.add(code);
        return next;
      });
      try {
        await toggleFavourite(code, was);
      } catch (e) {
        setCodes((prev) => {
          const next = new Set(prev);
          if (was) next.add(code);
          else next.delete(code);
          return next;
        });
        setError(
          e instanceof Error ? e.message : "Failed to update favourite."
        );
      }
    },
    [codes]
  );

  const favouriteList = useMemo(() => [...codes].sort(), [codes]);

  return {
    favouriteCodes: codes,
    favouriteList,
    isFavourite,
    toggle,
    loading,
    error,
    reload: () => setTick((n) => n + 1),
  };
}
