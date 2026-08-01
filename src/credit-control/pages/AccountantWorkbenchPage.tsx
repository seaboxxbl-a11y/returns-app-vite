/**
 * Accountant Workbench (Sprint 9) — read-only daily workspace.
 * Aggregates existing engines; never writes to Firestore.
 */

import { Link } from "react-router-dom";
import WorkbenchFilters from "../components/workbench/WorkbenchFilters";
import WorkbenchSummary from "../components/workbench/WorkbenchSummary";
import WorkbenchTable from "../components/workbench/WorkbenchTable";
import SearchBar from "../components/search/SearchBar";
import { useAccountantWorkbench } from "../hooks/useAccountantWorkbench";
import type { WorkbenchQuickFilter } from "../services/workbenchService";

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type KpiProps = {
  label: string;
  value: string;
  active: boolean;
  onClick: () => void;
  accent?: "default" | "amber" | "red";
};

function KpiCard({
  label,
  value,
  active,
  onClick,
  accent = "default",
}: KpiProps) {
  const valueClass =
    accent === "red"
      ? "text-red-800"
      : accent === "amber"
        ? "text-amber-800"
        : "text-gray-900";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border bg-white p-4 text-left shadow-sm transition ${
        active
          ? "border-blue-400 ring-2 ring-blue-200"
          : "border-gray-100 hover:bg-gray-50"
      }`}
    >
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
        {label}
      </dt>
      <dd className={`mt-2 text-xl font-semibold tabular-nums ${valueClass}`}>
        {value}
      </dd>
      <p className="mt-1 text-xs text-gray-500">Click to filter</p>
    </button>
  );
}

export default function AccountantWorkbenchPage() {
  const wb = useAccountantWorkbench();

  const toggleKpi = (f: WorkbenchQuickFilter) => {
    if (f === "") {
      wb.updateFilters({ quickFilter: "" });
      return;
    }
    wb.setQuickFilter(f);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">
                Accountant Workbench
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Read-only daily workspace — Reminder Engine + Collection Status
                (no writes).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <SearchBar />
              <button
                type="button"
                onClick={wb.reload}
                disabled={wb.loading}
                className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-60"
              >
                Refresh
              </button>
              <Link
                to="/credit-control"
                className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300"
              >
                Dashboard
              </Link>
              <Link
                to="/credit-control/workbench"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white"
              >
                Accountant Workbench
              </Link>
              <Link
                to="/credit-control/customers"
                className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300"
              >
                Customers
              </Link>
              <Link
                to="/credit-control/reports"
                className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300"
              >
                Reports
              </Link>
            </div>
          </div>
        </div>

        {wb.loading && (
          <p className="text-sm text-gray-500">Loading workbench…</p>
        )}
        {wb.error && (
          <div className="rounded-xl border border-red-100 bg-white p-4 text-sm text-red-700 shadow-sm">
            {wb.error}
          </div>
        )}

        {wb.kpis && !wb.loading && (
          <>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <KpiCard
                label="Reminder Due Today"
                value={String(wb.kpis.reminderDueToday)}
                active={wb.filters.quickFilter === "reminderDueToday"}
                onClick={() => toggleKpi("reminderDueToday")}
                accent="amber"
              />
              <KpiCard
                label="Due Today"
                value={String(wb.kpis.dueToday)}
                active={wb.filters.quickFilter === "dueToday"}
                onClick={() => toggleKpi("dueToday")}
              />
              <KpiCard
                label="Overdue"
                value={String(wb.kpis.overdue)}
                active={wb.filters.quickFilter === "overdue"}
                onClick={() => toggleKpi("overdue")}
                accent="amber"
              />
              <KpiCard
                label="Critical (90+)"
                value={String(wb.kpis.critical)}
                active={wb.filters.quickFilter === "critical"}
                onClick={() => toggleKpi("critical")}
                accent="red"
              />
              <KpiCard
                label="Pending Customers"
                value={String(wb.kpis.pendingCustomers)}
                active={wb.filters.quickFilter === "pendingCustomer"}
                onClick={() => toggleKpi("pendingCustomer")}
              />
              <KpiCard
                label="Total Outstanding"
                value={formatMoney(wb.kpis.totalOutstanding)}
                active={false}
                onClick={() => toggleKpi("")}
              />
            </dl>

            <WorkbenchFilters
              filters={wb.filters}
              documentTypes={wb.documentTypes}
              salespeople={wb.salespeople}
              onChange={wb.updateFilters}
              onClear={wb.clearFilters}
              onQuickFilter={wb.setQuickFilter}
            />

            <WorkbenchSummary summary={wb.summary} />

            <WorkbenchTable
              rows={wb.pageRows}
              sortKey={wb.sortKey}
              sortDir={wb.sortDir}
              onSort={wb.toggleSort}
              page={wb.page}
              totalPages={wb.totalPages}
              totalFiltered={wb.totalFiltered}
              pageSize={wb.pageSize}
              onPageChange={wb.setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
