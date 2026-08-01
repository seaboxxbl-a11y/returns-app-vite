/**
 * Management Reports & Analytics Centre (Sprint 12) — read-only.
 * Sprint 14: shells, skeletons, friendly errors, print classes.
 */

import { Link } from "react-router-dom";
import ReportsDashboard from "../components/reports/ReportsDashboard";
import ReportsFilters from "../components/reports/ReportsFilters";
import SearchBar from "../components/search/SearchBar";
import {
  CcChartSkeleton,
  CcErrorCard,
  CcPageShell,
  CcTableSkeleton,
} from "../components/ui/CcUi";
import { useReports } from "../hooks/useReports";

export default function ReportsPage() {
  const {
    loading,
    error,
    filters,
    updateFilters,
    clearFilters,
    dataset,
    exportCurrent,
    reload,
  } = useReports();

  return (
    <CcPageShell wide className="print:bg-white">
      <div className="cc-card cc-card-static">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="cc-title">Management Reports & Analytics</h1>
            <p className="cc-subtitle">
              Read-only statistics from existing Credit Control collections.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 cc-no-print">
            <SearchBar />
            <button
              type="button"
              onClick={reload}
              disabled={loading}
              className="cc-btn bg-white text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-60"
            >
              Refresh
            </button>
            <Link
              to="/credit-control"
              className="cc-btn bg-gray-200 text-gray-800 hover:bg-gray-300"
            >
              Dashboard
            </Link>
            <Link
              to="/credit-control/customers"
              className="cc-btn bg-gray-200 text-gray-800 hover:bg-gray-300"
            >
              Customers
            </Link>
            <Link
              to="/credit-control/workbench"
              className="cc-btn bg-gray-200 text-gray-800 hover:bg-gray-300"
            >
              Workbench
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 cc-no-print">
          <button
            type="button"
            disabled={!dataset || loading}
            onClick={() => exportCurrent("pdf")}
            className="cc-btn bg-gray-800 text-xs text-white hover:bg-gray-900 disabled:opacity-50"
          >
            Export PDF
          </button>
          <button
            type="button"
            disabled={!dataset || loading}
            onClick={() => exportCurrent("excel")}
            className="cc-btn bg-green-700 text-xs text-white hover:bg-green-800 disabled:opacity-50"
          >
            Export Excel
          </button>
          <button
            type="button"
            disabled={!dataset || loading}
            onClick={() => exportCurrent("csv")}
            className="cc-btn bg-blue-700 text-xs text-white hover:bg-blue-800 disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>
      </div>

      {loading && (
        <>
          <CcTableSkeleton rows={4} cols={4} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <CcChartSkeleton />
            <CcChartSkeleton />
          </div>
        </>
      )}
      {error && !loading && (
        <CcErrorCard
          title="Unable to load reports"
          message={error}
          onRetry={reload}
        />
      )}

      {dataset && !loading && (
        <>
          <ReportsFilters
            filters={filters}
            customerOptions={dataset.customerOptions}
            clientCodeOptions={dataset.clientCodeOptions}
            onChange={updateFilters}
            onClear={clearFilters}
          />
          <ReportsDashboard data={dataset} />
        </>
      )}
    </CcPageShell>
  );
}
