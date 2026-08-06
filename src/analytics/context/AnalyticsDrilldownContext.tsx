/**
 * Global Analytics drill-down context — slide-over panel from any KPI/chart/row.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AnalyticsFactRow, AnalyticsKPI } from "../services/query/queryTypes";
import type { ExecutiveDashboardFilters } from "../services/executiveDashboardService";
import AnalyticsDetailSlideOver from "../components/interactive/AnalyticsDetailSlideOver";

export type DrilldownKind =
  | "customer"
  | "product"
  | "collection"
  | "supplier"
  | "kpi"
  | "chart"
  | "generic";

export type DrilldownPayload = {
  kind: DrilldownKind;
  title: string;
  subtitle?: string;
  /** Customer / product / collection key */
  key?: string;
  label?: string;
  kpi?: AnalyticsKPI;
  kpis?: AnalyticsKPI[];
  chartFacts?: AnalyticsFactRow[];
  metricLabel?: string;
  filters?: ExecutiveDashboardFilters;
  /** Optional pre-loaded summary lines */
  summaryLines?: { label: string; value: string }[];
};

type DrilldownContextValue = {
  open: boolean;
  payload: DrilldownPayload | null;
  openDrilldown: (payload: DrilldownPayload) => void;
  closeDrilldown: () => void;
};

const DrilldownContext = createContext<DrilldownContextValue | null>(null);

export function AnalyticsDrilldownProvider({ children }: { children: ReactNode }) {
  const [payload, setPayload] = useState<DrilldownPayload | null>(null);

  const closeDrilldown = useCallback(() => setPayload(null), []);
  const openDrilldown = useCallback((p: DrilldownPayload) => setPayload(p), []);

  useEffect(() => {
    if (!payload) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrilldown();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [payload, closeDrilldown]);

  const value = useMemo(
    () => ({
      open: Boolean(payload),
      payload,
      openDrilldown,
      closeDrilldown,
    }),
    [payload, openDrilldown, closeDrilldown]
  );

  return (
    <DrilldownContext.Provider value={value}>
      {children}
      {payload && (
        <AnalyticsDetailSlideOver
          payload={payload}
          onClose={closeDrilldown}
        />
      )}
    </DrilldownContext.Provider>
  );
}

export function useAnalyticsDrilldown(): DrilldownContextValue {
  const ctx = useContext(DrilldownContext);
  if (!ctx) {
    throw new Error(
      "useAnalyticsDrilldown must be used within AnalyticsDrilldownProvider"
    );
  }
  return ctx;
}

/** Safe hook — returns no-op when provider missing (e.g. tests). */
export function useAnalyticsDrilldownOptional(): DrilldownContextValue | null {
  return useContext(DrilldownContext);
}
