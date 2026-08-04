/**
 * Seaboxx Analytics — Executive Dashboard V1 (Sprint A6) + Mobile V2.
 * Single calculation engine via useExecutiveDashboard.
 * Mobile (<768px) uses UI-only Mobile V2 shell; desktop layout unchanged.
 */

import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "../components/executive/executive.css";
import AnalyticsNav from "../components/AnalyticsNav";
import AnalyticsHowToUse from "../components/AnalyticsHowToUse";
import ExecutiveCharts from "../components/executive/ExecutiveCharts";
import ExecutiveEmpty from "../components/executive/ExecutiveEmpty";
import ExecutiveError from "../components/executive/ExecutiveError";
import ExecutiveFilterBar from "../components/executive/ExecutiveFilterBar";
import ExecutiveKPICards from "../components/executive/ExecutiveKPICards";
import ExecutiveLoading from "../components/executive/ExecutiveLoading";
import ExecutiveSummaryTable from "../components/executive/ExecutiveSummaryTable";
import ExecutiveToolbar from "../components/executive/ExecutiveToolbar";
import ExecutiveValidationPanel from "../components/executive/ExecutiveValidationPanel";
import ExecutiveMobileV2 from "../components/executive/mobile/ExecutiveMobileV2";
import { useExecutiveDashboard } from "../hooks/useExecutiveDashboard";
import { useIsMobile } from "../hooks/useIsMobile";
import { exportAnalyticsResult } from "../services/analyticsExportService";
import { clearFactsCache } from "../services/query/queryExecutor";
import type { ExecutiveDashboardFilters } from "../services/executiveDashboardService";

function describeFilters(f: ExecutiveDashboardFilters): string {
  const parts: string[] = [];
  if (f.preset && f.preset !== "all") parts.push(`Period=${f.preset}`);
  if (f.customers?.[0]) parts.push(`Customer=${f.customers[0]}`);
  if (f.suppliers?.[0]) parts.push(`Supplier=${f.suppliers[0]}`);
  if (f.products?.[0]) parts.push(`Product=${f.products[0]}`);
  if (f.collections?.[0]) parts.push(`Collection=${f.collections[0]}`);
  if (f.customerTypes?.[0]) parts.push(`Customer Type=${f.customerTypes[0]}`);
  if (f.salesChannels?.[0]) parts.push(`Sales Channel=${f.salesChannels[0]}`);
  if (f.productGroups?.[0]) parts.push(`Rayon=${f.productGroups[0]}`);
  if (f.brands?.[0]) parts.push(`Brand=${f.brands[0]}`);
  if (f.searchText) parts.push(`Search=${f.searchText}`);
  return parts.length ? parts.join(" · ") : "None";
}

export default function ExecutiveDashboardPage() {
  const nav = useNavigate();
  const dash = useExecutiveDashboard();
  const isMobile = useIsMobile();
  const [exportBusy, setExportBusy] = useState(false);

  const exportContext = useMemo(
    () => ({
      periodLabel:
        dash.applied.comparisonMode && dash.applied.comparisonMode !== "none"
          ? dash.data?.comparisonLabel ?? "Comparison"
          : dash.applied.preset === "all"
            ? "All Data"
            : dash.applied.preset,
      filtersLabel: describeFilters(dash.applied),
      comparisonLabel: dash.data?.comparisonLabel ?? "None",
    }),
    [dash.applied, dash.data?.comparisonLabel]
  );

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
          dash.data.bySalesChannel,
        ],
        extraSheetNames: ["Customers", "Suppliers", "Products", "Sales Channel"],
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
    <div className={`ax-exec${isMobile ? " ax-exec--mobile-v2" : ""}`}>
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
            <div className="flex flex-wrap items-center gap-2">
              <AnalyticsHowToUse surface="executive" />
              <ExecutiveToolbar
                usingDemoData={dash.data?.usingDemoData}
                onRefresh={onRefresh}
                onExport={(f) => void onExport(f)}
                exportBusy={exportBusy}
                hideExports={isMobile}
              />
            </div>
          </div>
        </header>

        {dash.loading && !isMobile && <ExecutiveLoading />}

        {!dash.loading && dash.error && !isMobile && (
          <ExecutiveError message={dash.error} onRetry={onRefresh} />
        )}

        {isMobile ? (
          <ExecutiveMobileV2
            draft={dash.draft}
            onChange={dash.setDraft}
            onApply={dash.applyFilters}
            onClear={dash.clearFilters}
            data={dash.data}
            filterOptions={dash.data?.filterOptions}
            exportContext={exportContext}
            onExport={(f) => void onExport(f)}
            exportBusy={exportBusy}
            showContent={!dash.loading && !dash.error && Boolean(dash.data)}
            loadingSlot={dash.loading ? <ExecutiveLoading /> : null}
            errorSlot={
              !dash.loading && dash.error ? (
                <ExecutiveError message={dash.error} onRetry={onRefresh} />
              ) : null
            }
            emptySlot={
              <ExecutiveEmpty
                onImport={() => nav("/analytics/import-centre")}
              />
            }
          />
        ) : (
          <>
            <ExecutiveFilterBar
              draft={dash.draft}
              onChange={dash.setDraft}
              onApply={dash.applyFilters}
              onClear={dash.clearFilters}
              options={dash.data?.filterOptions}
            />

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
                      bySalesChannel={dash.data.bySalesChannel}
                      filteredTransactions={
                        dash.data.filteredTransactions ?? []
                      }
                      comparisonLabel={dash.data.comparisonLabel}
                      exportContext={exportContext}
                    />
                    <ExecutiveSummaryTable
                      result={dash.data.overview}
                      onExport={(format) => void onExport(format)}
                    />
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
