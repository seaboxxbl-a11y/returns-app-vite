/**
 * Seaboxx Analytics — Executive Dashboard V1 (Sprint A6).
 * Consumes runAnalyticsQuery() only via useExecutiveDashboard.
 */

import { useNavigate } from "react-router-dom";
import "../components/executive/executive.css";
import ExecutiveCharts from "../components/executive/ExecutiveCharts";
import ExecutiveEmpty from "../components/executive/ExecutiveEmpty";
import ExecutiveError from "../components/executive/ExecutiveError";
import ExecutiveFilterBar from "../components/executive/ExecutiveFilterBar";
import ExecutiveKPICards from "../components/executive/ExecutiveKPICards";
import ExecutiveLoading from "../components/executive/ExecutiveLoading";
import ExecutiveSummaryTable from "../components/executive/ExecutiveSummaryTable";
import ExecutiveToolbar from "../components/executive/ExecutiveToolbar";
import { useExecutiveDashboard } from "../hooks/useExecutiveDashboard";

export default function ExecutiveDashboardPage() {
  const nav = useNavigate();
  const dash = useExecutiveDashboard();

  return (
    <div className="ax-exec">
      <div className="ax-exec-inner">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
              Seaboxx Analytics
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-50">
              Executive Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Powered by the Universal Analytics Query Engine — credit notes signed automatically.
            </p>
          </div>
          <ExecutiveToolbar
            usingDemoData={dash.data?.usingDemoData}
            onRefresh={dash.reload}
          />
        </header>

        <ExecutiveFilterBar
          draft={dash.draft}
          onChange={dash.setDraft}
          onApply={dash.applyFilters}
          onClear={dash.clearFilters}
        />

        {dash.loading && <ExecutiveLoading />}

        {!dash.loading && dash.error && (
          <ExecutiveError message={dash.error} onRetry={dash.reload} />
        )}

        {!dash.loading && !dash.error && dash.data && (
          <div className="ax-exec-fade space-y-5">
            {!dash.data.overview.kpis.length ? (
              <ExecutiveEmpty
                onImport={() => nav("/analytics/import-centre")}
              />
            ) : (
              <>
                <ExecutiveKPICards kpis={dash.data.overview.kpis} />
                <ExecutiveCharts
                  overview={dash.data.overview}
                  byCustomer={dash.data.byCustomer}
                  bySupplier={dash.data.bySupplier}
                  byProduct={dash.data.byProduct}
                  byCollection={dash.data.byCollection}
                  byCustomerType={dash.data.byCustomerType}
                  bySalesperson={dash.data.bySalesperson}
                />
                <ExecutiveSummaryTable result={dash.data.overview} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
