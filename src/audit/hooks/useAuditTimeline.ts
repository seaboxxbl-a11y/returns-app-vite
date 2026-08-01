/**
 * Entity timeline hook (Sprint A12).
 */

import { useCallback, useEffect, useState } from "react";
import type {
  AuditFilters,
  AuditTimeline,
  AuditTimelineKind,
} from "../models/AuditTypes";
import {
  getAuditTimeline,
  subscribeToAuditTrail,
} from "../services/auditService";

export function useAuditTimeline(input: {
  kind: AuditTimelineKind;
  subjectId: string;
  subjectLabel?: string;
  filters?: AuditFilters;
}) {
  const [timeline, setTimeline] = useState<AuditTimeline | null>(null);
  const filtersKey = JSON.stringify(input.filters ?? { preset: "all" });

  const reload = useCallback(() => {
    if (!input.subjectId) {
      setTimeline(null);
      return;
    }
    const filters = (JSON.parse(filtersKey) as AuditFilters) ?? { preset: "all" };
    setTimeline(
      getAuditTimeline({
        kind: input.kind,
        subjectId: input.subjectId,
        subjectLabel: input.subjectLabel,
        filters,
      })
    );
  }, [input.kind, input.subjectId, input.subjectLabel, filtersKey]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    return subscribeToAuditTrail(() => reload());
  }, [reload]);

  return { timeline, reload };
}
