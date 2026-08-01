/**
 * Payment Promises hook (Sprint 11).
 * Single coordinated load; memoized derived lists.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  cancelPromise,
  computeCustomerPromiseKpis,
  computePromiseDashboardStats,
  createPromise,
  displayPromiseStatus,
  fulfillPromise,
  getBrokenPromises,
  getCustomerPromises,
  getOutstandingPromises,
  getUpcomingPromises,
  listAllPromises,
  softDeletePromise,
  updatePromise,
} from "../services/paymentPromiseService";
import type {
  CreatePaymentPromiseInput,
  PaymentPromise,
  UpdatePaymentPromiseInput,
} from "../types/paymentPromises";

/**
 * @param customerCode When set, loads that customer's promises.
 * When empty and `scope` is `all`, loads all promises (dashboard / workbench).
 */
export function usePaymentPromises(args?: {
  customerCode?: string;
  /** Default: customer when customerCode set, else all. */
  scope?: "customer" | "all";
}) {
  const customerCode = (args?.customerCode ?? "").trim();
  const scope =
    args?.scope ?? (customerCode ? "customer" : "all");

  const [promises, setPromises] = useState<PaymentPromise[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const rows =
          scope === "customer" && customerCode
            ? await getCustomerPromises(customerCode)
            : await listAllPromises();
        if (!cancelled) setPromises(rows);
      } catch (e) {
        if (!cancelled) {
          setPromises([]);
          setError(
            e instanceof Error ? e.message : "Failed to load promises."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [customerCode, scope, tick]);

  const activePromises = useMemo(
    () =>
      getOutstandingPromises(promises).filter(
        (p) => displayPromiseStatus(p) === "Active"
      ),
    [promises]
  );

  const upcomingPromises = useMemo(
    () => getUpcomingPromises(promises),
    [promises]
  );

  const brokenPromises = useMemo(
    () => getBrokenPromises(promises),
    [promises]
  );

  const historyPromises = useMemo(
    () =>
      promises.filter(
        (p) =>
          p.status === "Fulfilled" ||
          p.status === "Cancelled" ||
          p.status === "Broken"
      ),
    [promises]
  );

  const customerKpis = useMemo(
    () => computeCustomerPromiseKpis(promises),
    [promises]
  );

  const dashboardStats = useMemo(
    () => computePromiseDashboardStats(promises),
    [promises]
  );

  const add = useCallback(async (input: CreatePaymentPromiseInput) => {
    setSaving(true);
    setError(null);
    try {
      await createPromise(input);
      setTick((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create promise.");
      throw e;
    } finally {
      setSaving(false);
    }
  }, []);

  const edit = useCallback(
    async (id: string, patch: UpdatePaymentPromiseInput) => {
      setSaving(true);
      setError(null);
      try {
        await updatePromise(id, patch);
        setTick((n) => n + 1);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to update promise.");
        throw e;
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const fulfill = useCallback(async (id: string) => {
    setSaving(true);
    setError(null);
    try {
      await fulfillPromise(id);
      setTick((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fulfill promise.");
      throw e;
    } finally {
      setSaving(false);
    }
  }, []);

  const cancel = useCallback(async (id: string) => {
    setSaving(true);
    setError(null);
    try {
      await cancelPromise(id);
      setTick((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to cancel promise.");
      throw e;
    } finally {
      setSaving(false);
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    setSaving(true);
    setError(null);
    try {
      await softDeletePromise(id);
      setTick((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete promise.");
      throw e;
    } finally {
      setSaving(false);
    }
  }, []);

  return {
    promises,
    activePromises,
    upcomingPromises,
    brokenPromises,
    historyPromises,
    customerKpis,
    dashboardStats,
    loading,
    saving,
    error,
    displayStatus: displayPromiseStatus,
    add,
    edit,
    fulfill,
    cancel,
    remove,
    reload: () => setTick((n) => n + 1),
  };
}
