/**
 * Customer Analysis — V1 (calculation engine only).
 * Phase 1: workspace shell + filter drawer (UI only).
 */

import { useCallback, useEffect, useState } from "react";
import AnalyticsWorkspaceLayout, {
  AnalyticsSection,
} from "../components/AnalyticsWorkspaceLayout";
import AnalysisTable from "../components/AnalysisTable";
import AnalyticsPageActions from "../components/interactive/AnalyticsPageActions";
import ExecutiveFilterBar from "../components/executive/ExecutiveFilterBar";
import ExecutiveKPICards from "../components/executive/ExecutiveKPICards";
import ExecutiveLoading from "../components/executive/ExecutiveLoading";
import ExecutiveError from "../components/executive/ExecutiveError";
import ExecutiveValidationPanel from "../components/executive/ExecutiveValidationPanel";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";
import {
  loadDimensionAnalysis,
  type AnalysisBundle,
} from "../services/analysisService";
import type { ExecutiveDashboardFilters } from "../services/executiveDashboardService";
import { exportAnalyticsResult } from "../services/analyticsExportService";

const DEFAULT: ExecutiveDashboardFilters = {
  preset: "all",
  comparisonMode: "none",
};

export default function CustomersPage() {
  const analyticsLabels = useAnalyticsLabels();
  const [draft, setDraft] = useState(DEFAULT);
  const [applied, setApplied] = useState(DEFAULT);
  const [data, setData] = useState<AnalysisBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const labels = analyticsLabels.pages.customers;

  const reload = useCallback(async (filters: ExecutiveDashboardFilters) => {
    setLoading(true);
    setError(null);
    try {
      setData(await loadDimensionAnalysis("customer", filters));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(applied);
  }, [applied, reload]);

  const runExport = async (format: "excel" | "pdf" | "csv") => {
    if (!data) return;
    setExportBusy(true);
    try {
      await exportAnalyticsResult({
        format,
        title: "Customer Analysis",
        overview: data.result,
        comparisonLabel: data.comparisonLabel,
        validation: data.validation,
      });
    } finally {
      setExportBusy(false);
    }
  };

  const toolbar = (
    <>
      <ExecutiveFilterBar
        draft={draft}
        applied={applied}
        onChange={setDraft}
        onApply={(next) => setApplied(next ?? { ...draft })}
        onClear={() => {
          setDraft(DEFAULT);
          setApplied(DEFAULT);
        }}
        options={data?.filterOptions}
      />
      <AnalyticsPageActions
        exportBusy={exportBusy}
        disabled={!data}
        onExport={(format) => void runExport(format === "png" ? "pdf" : format)}
      />
      <button
        type="button"
        className="ax-exec-btn-ghost ax-no-print"
        onClick={() => void reload(applied)}
      >
        Refresh
      </button>
    </>
  );

  return (
    <AnalyticsWorkspaceLayout
      title={labels.title}
      subtitle={labels.subtitle}
      toolbar={toolbar}
    >
      {loading && <ExecutiveLoading />}
      {!loading && error && (
        <ExecutiveError message={error} onRetry={() => void reload(applied)} />
      )}
      {!loading && !error && data && (
        <div className="ax-exec-fade space-y-4">
          <ExecutiveValidationPanel validation={data.validation} />
          <AnalyticsSection title={analyticsLabels.sections.kpis} viewTag="finance-detail">
            <ExecutiveKPICards
              kpis={data.result.kpis}
              comparisonLabel={data.comparisonLabel}
              filters={applied}
            />
          </AnalyticsSection>
          <AnalyticsSection title={analyticsLabels.sections.tables} viewTag="sales-detail">
            <AnalysisTable
              result={data.result}
              groupLabel="Customer"
              drilldownKind="customer"
            />
          </AnalyticsSection>
        </div>
      )}
    </AnalyticsWorkspaceLayout>
  );
}
