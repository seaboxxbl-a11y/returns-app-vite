/**
 * Seaboxx Analytics — Executive Dashboard V1 (Sprint A6).
 * Single calculation engine via useExecutiveDashboard.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../components/executive/executive.css";
import AnalyticsNav from "../components/AnalyticsNav";
import ExecutiveCharts from "../components/executive/ExecutiveCharts";
import ExecutiveEmpty from "../components/executive/ExecutiveEmpty";
import ExecutiveError from "../components/executive/ExecutiveError";
import ExecutiveFilterBar from "../components/executive/ExecutiveFilterBar";
import ExecutiveKPICards from "../components/executive/ExecutiveKPICards";
import ExecutiveLoading from "../components/executive/ExecutiveLoading";
import ExecutiveSummaryTable from "../components/executive/ExecutiveSummaryTable";
import ExecutiveToolbar from "../components/executive/ExecutiveToolbar";
import ExecutiveValidationPanel from "../components/executive/ExecutiveValidationPanel";
import { useExecutiveDashboard } from "../hooks/useExecutiveDashboard";
import { exportAnalyticsResult } from "../services/analyticsExportService";
import { clearFactsCache } from "../services/query/queryExecutor";

export default function ExecutiveDashboardPage() {
  const nav = useNavigate();
  const dash = useExecutiveDashboard();
  const [exportBusy, setExportBusy] = useState(false);

  const onExport = async (format: "excel" | "pdf" | "csv") => {
    if (!dash.data) return;
    setExportBusy(true);
    try {
      await exportAnalyticsResult({
        format,
        title: "Executive Dashboard",
        subtitle: dash.data.comparisonLabel ?? undefined,
        overview: dash.data.overview,
        comparisonLabel: dash.data.comparisonLabel,
        validation: dash.data.validation,
        extraSheets: [
          dash.data.byCustomer,
          dash.data.bySupplier,
          dash.data.byProduct,
        ],
        extraSheetNames: ["Customers", "Suppliers", "Products"],
      });
    } finally {
      setExportBusy(false);
    }
  };

  const onRefresh = () => {
    clearFactsCache();
    dash.reload();
  };

  return (
    <div className="ax-exec">
      <div className="ax-exec-inner">
        <header className="flex flex-col gap-3">
          <AnalyticsNav />
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
                Seaboxx Analytics
              </p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-50">
                Executive Dashboard
              </h1>
              <p className="mt-1 text-sm text-slate-400">
                Powered by the Universal Analytics Query Engine — credit notes
                signed automatically.
              </p>
              {dash.data && !dash.data.usingDemoData && (
                <p className="mt-1 text-xs text-slate-500">
                  Live facts: {dash.data.factCount.toLocaleString()} · Sales
                  rows: {dash.data.salesFactCount.toLocaleString()}
                  {dash.data.overview.summary.filteredRowCount != null && (
                    <>
                      {" "}
                      · In view:{" "}
                      {dash.data.overview.summary.filteredRowCount.toLocaleString()}
                    </>
                  )}
                </p>
              )}
            </div>
            <ExecutiveToolbar
              usingDemoData={dash.data?.usingDemoData}
              onRefresh={onRefresh}
              onExport={(f) => void onExport(f)}
              exportBusy={exportBusy}
            />
          </div>
        </header>

        <ExecutiveFilterBar
          draft={dash.draft}
          onChange={dash.setDraft}
          onApply={dash.applyFilters}
          onClear={dash.clearFilters}
          options={dash.data?.filterOptions}
        />

        {dash.loading && <ExecutiveLoading />}

        {!dash.loading && dash.error && (
          <ExecutiveError message={dash.error} onRetry={onRefresh} />
        )}

        {!dash.loading && !dash.error && dash.data && (
          <div className="ax-exec-fade space-y-5">
            {!dash.data.overview.kpis.length ? (
              <ExecutiveEmpty
                onImport={() => nav("/analytics/import-centre")}
              />
            ) : (
              <>
                {dash.data.validation && (
                  <ExecutiveValidationPanel
                    validation={dash.data.validation}
                  />
                )}
                <ExecutiveKPICards
                  kpis={dash.data.overview.kpis}
                  comparisonLabel={dash.data.comparisonLabel}
                />
                <ExecutiveCharts
                  overview={dash.data.overview}
                  byCustomer={dash.data.byCustomer}
                  bySupplier={dash.data.bySupplier}
                  byProduct={dash.data.byProduct}
                  byCollection={dash.data.byCollection}
                  byCustomerType={dash.data.byCustomerType}
                  bySalesperson={dash.data.bySalesperson}
                  filteredTransactions={dash.data.filteredTransactions ?? []}
                  comparisonLabel={dash.data.comparisonLabel}
                />
                <ExecutiveSummaryTable
                  result={dash.data.overview}
                  onExport={(format) => void onExport(format)}
                />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
