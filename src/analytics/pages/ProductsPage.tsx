/**
 * Products & Suppliers analysis — V1 (existing Products page completed).
 */

import { useCallback, useEffect, useState } from "react";
import AnalyticsWorkspaceLayout, {
  AnalyticsSection,
} from "../components/AnalyticsWorkspaceLayout";
import AnalysisTable from "../components/AnalysisTable";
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

type Tab = "product" | "supplier" | "brand" | "collection";

export default function ProductsPage() {
  const analyticsLabels = useAnalyticsLabels();
  const [tab, setTab] = useState<Tab>("product");
  const [draft, setDraft] = useState(DEFAULT);
  const [applied, setApplied] = useState(DEFAULT);
  const [data, setData] = useState<AnalysisBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(
    async (filters: ExecutiveDashboardFilters, group: Tab) => {
      setLoading(true);
      setError(null);
      try {
        setData(await loadDimensionAnalysis(group, filters));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setData(null);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void reload(applied, tab);
  }, [applied, tab, reload]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "product", label: "Products" },
    { id: "supplier", label: "Suppliers" },
    { id: "brand", label: "Brands" },
    { id: "collection", label: "Collections" },
  ];

  return (
    <AnalyticsWorkspaceLayout
      title={analyticsLabels.pages.products.title}
      subtitle={analyticsLabels.pages.products.subtitle}
      toolbar={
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
          <button
            type="button"
            className="ax-exec-btn-ghost"
            disabled={!data}
            onClick={() =>
              data &&
              void exportAnalyticsResult({
                format: "excel",
                title: "Products & Suppliers",
                overview: data.result,
                comparisonLabel: data.comparisonLabel,
              })
            }
          >
            Excel
          </button>
          <button
            type="button"
            className="ax-exec-btn-ghost"
            disabled={!data}
            onClick={() =>
              data &&
              void exportAnalyticsResult({
                format: "csv",
                title: "Products & Suppliers",
                overview: data.result,
              })
            }
          >
            CSV
          </button>
          <button
            type="button"
            className="ax-exec-btn-ghost"
            disabled={!data}
            onClick={() =>
              data &&
              void exportAnalyticsResult({
                format: "pdf",
                title: "Products & Suppliers",
                overview: data.result,
              })
            }
          >
            PDF
          </button>
        </>
      }
    >
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium min-h-9 ${
              tab === t.id
                ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40"
                : "bg-slate-800/80 text-slate-400"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <ExecutiveLoading />}
      {!loading && error && (
        <ExecutiveError
          message={error}
          onRetry={() => void reload(applied, tab)}
        />
      )}
      {!loading && !error && data && (
        <div className="ax-exec-fade space-y-4">
          <ExecutiveValidationPanel validation={data.validation} />
          <AnalyticsSection title={analyticsLabels.sections.kpis}>
            <ExecutiveKPICards
              kpis={data.result.kpis}
              comparisonLabel={data.comparisonLabel}
              filters={applied}
            />
          </AnalyticsSection>
          <AnalyticsSection title={analyticsLabels.sections.tables}>
            <AnalysisTable
              result={data.result}
              groupLabel={tabs.find((t) => t.id === tab)?.label ?? "Name"}
              drilldownKind={
                tab === "collection"
                  ? "collection"
                  : tab === "supplier"
                    ? "supplier"
                    : "product"
              }
            />
          </AnalyticsSection>
        </div>
      )}
    </AnalyticsWorkspaceLayout>
  );
}
