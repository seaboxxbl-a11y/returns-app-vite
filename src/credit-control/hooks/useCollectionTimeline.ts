/**
 * Collection Timeline hook (Sprint 10).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  canEditManualActivity,
  createManualActivity,
  listActivitiesForClient,
  softDeleteActivity,
  syncSystemActivitiesForCustomer,
  updateManualActivity,
  type CreateManualActivityInput,
} from "../services/collectionActivityService";
import type {
  CollectionActivity,
  CollectionActivityFilters,
  CollectionActivityType,
} from "../types/collectionActivities";

const EMPTY_FILTERS: CollectionActivityFilters = {
  search: "",
  activityType: "",
  invoiceNumber: "",
  user: "",
  dateFrom: "",
  dateTo: "",
};

export function useCollectionTimeline(args: {
  clientCode: string;
  customerName: string;
  invoices: Array<{
    invoiceNumber: string;
    amount: number;
    dueDate: string | number | null;
    status: string;
    lastImportedAt?: string | null;
    importBatchId?: string | null;
  }>;
  /** When false, skip system sync (e.g. other tabs). */
  enabled?: boolean;
}) {
  const enabled = args.enabled !== false;
  const [activities, setActivities] = useState<CollectionActivity[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] =
    useState<CollectionActivityFilters>(EMPTY_FILTERS);
  const [tick, setTick] = useState(0);

  const invoiceKey = args.invoices
    .map((i) => i.invoiceNumber)
    .sort()
    .join("|");

  useEffect(() => {
    if (!enabled || !args.clientCode.trim()) {
      setActivities([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        await syncSystemActivitiesForCustomer({
          clientCode: args.clientCode,
          customerName: args.customerName,
          invoices: args.invoices,
        });
        const rows = await listActivitiesForClient(args.clientCode);
        if (!cancelled) setActivities(rows);
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : "Failed to load timeline."
          );
          try {
            const rows = await listActivitiesForClient(args.clientCode);
            if (!cancelled) setActivities(rows);
          } catch {
            if (!cancelled) setActivities([]);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- invoiceKey tracks invoice list
  }, [
    enabled,
    args.clientCode,
    args.customerName,
    invoiceKey,
    tick,
  ]);

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const invQ = filters.invoiceNumber.trim().toLowerCase();
    const userQ = filters.user.trim().toLowerCase();

    return activities.filter((a) => {
      if (filters.activityType && a.activityType !== filters.activityType) {
        return false;
      }
      if (invQ && !(a.invoiceNumber || "").toLowerCase().includes(invQ)) {
        return false;
      }
      if (userQ && !a.createdBy.toLowerCase().includes(userQ)) return false;
      if (filters.dateFrom && a.createdAt.slice(0, 10) < filters.dateFrom) {
        return false;
      }
      if (filters.dateTo && a.createdAt.slice(0, 10) > filters.dateTo) {
        return false;
      }
      if (q) {
        const hay = [a.note, a.activityType, a.invoiceNumber || "", a.createdBy]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, filters]);

  const users = useMemo(() => {
    return [...new Set(activities.map((a) => a.createdBy).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b)
    );
  }, [activities]);

  const addNote = useCallback(
    async (input: Omit<CreateManualActivityInput, "clientCode">) => {
      setSaving(true);
      setError(null);
      try {
        await createManualActivity({
          ...input,
          clientCode: args.clientCode,
        });
        setTick((n) => n + 1);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to save note.");
        throw e;
      } finally {
        setSaving(false);
      }
    },
    [args.clientCode]
  );

  const editNote = useCallback(
    async (
      activityId: string,
      patch: {
        note?: string;
        activityType?: CollectionActivityType;
        invoiceNumber?: string | null;
      }
    ) => {
      setSaving(true);
      setError(null);
      try {
        await updateManualActivity(activityId, patch);
        setTick((n) => n + 1);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to update note.");
        throw e;
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const removeNote = useCallback(async (activityId: string) => {
    setSaving(true);
    setError(null);
    try {
      await softDeleteActivity(activityId);
      setTick((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete note.");
      throw e;
    } finally {
      setSaving(false);
    }
  }, []);

  return {
    activities: filtered,
    allCount: activities.length,
    loading,
    saving,
    error,
    filters,
    setFilters,
    users,
    addNote,
    editNote,
    removeNote,
    canEdit: canEditManualActivity,
    reload: () => setTick((n) => n + 1),
  };
}
