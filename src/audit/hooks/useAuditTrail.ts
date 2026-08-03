/**
 * Audit trail query hook (Sprint A12).
 */

import { useCallback, useEffect, useState } from "react";
import type { AuditEvent, AuditFilters } from "../models/AuditTypes";
import {
  queryAuditEvents,
  subscribeToAuditTrail,
} from "../services/auditService";

const DEFAULT_FILTERS: AuditFilters = {
  preset: "thisMonth",
  searchText: "",
};

export function useAuditTrail(initial?: AuditFilters) {
  const [filters, setFilters] = useState<AuditFilters>(initial ?? DEFAULT_FILTERS);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [tookMs, setTookMs] = useState(0);
  const [loading, setLoading] = useState(true);

  const reload = useCallback((next?: AuditFilters) => {
    const f = next ?? filters;
    setLoading(true);
    const result = queryAuditEvents(f);
    setEvents(result.events);
    setTotal(result.total);
    setTookMs(result.tookMs);
    setLoading(false);
  }, [filters]);

  useEffect(() => {
    reload(filters);
  }, [filters, reload]);

  useEffect(() => {
    return subscribeToAuditTrail(() => {
      reload();
    });
  }, [reload]);

  useEffect(() => {
    // Ensure Firestore audit listener is running when Audit page mounts
    void import("../services/firestoreAuditTrail").then((m) => {
      m.startFirestoreAuditTrailListener();
    });
  }, []);

  const updateFilters = useCallback((patch: Partial<AuditFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  return {
    filters,
    setFilters,
    updateFilters,
    events,
    total,
    tookMs,
    loading,
    reload,
  };
}
