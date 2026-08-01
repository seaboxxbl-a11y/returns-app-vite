/**
 * Credit Control Dashboard (Sprint 5) — read-only.
 * Data from cc_invoices, cc_pendingCustomers, cc_importHistory only.
 */

import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import QuickFilterBar, {
  type QuickFilterId,
} from "../components/search/QuickFilterBar";
import SavedViews from "../components/search/SavedViews";
import SearchBar from "../components/search/SearchBar";
import {
  CcCardSkeleton,
  CcErrorCard,
  CcPageShell,
} from "../components/ui/CcUi";
import { useCreditControlDashboard } from "../hooks/useCreditControlDashboard";
import { usePaymentPromises } from "../hooks/usePaymentPromises";
import { useReminderEngine } from "../hooks/useReminderEngine";
import { useCustomerStatuses } from "../hooks/useCustomerStatus";
import { useReferenceCustomers } from "../hooks/useReferenceCustomers";
import { useSavedViews } from "../hooks/useSavedViews";
import type { CollectionStatus } from "../services/customerStatusService";

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

type KpiProps = {
  label: string;
  value: string;
  accent?: "default" | "amber" | "green";
};

function KpiCard({ label, value, accent = "default" }: KpiProps) {
  const valueClass =
    accent === "amber"
      ? "text-amber-800"
      : accent === "green"
        ? "text-green-800"
        : "text-gray-900";
  return (
    <div className="cc-kpi rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
        {label}
      </dt>
      <dd className={`mt-2 text-xl font-semibold tabular-nums ${valueClass}`}>
        {value}
      </dd>
    </div>
  );
}

type StatusKpiProps = {
  label: string;
  value: number;
  status: CollectionStatus;
  accent: "grey" | "red" | "orange" | "yellow" | "green";
};

function StatusKpiCard({ label, value, status, accent }: StatusKpiProps) {
  const ring =
    accent === "red"
      ? "border-red-200 hover:bg-red-50"
      : accent === "orange"
        ? "border-orange-200 hover:bg-orange-50"
        : accent === "yellow"
          ? "border-yellow-200 hover:bg-yellow-50"
          : accent === "green"
            ? "border-green-200 hover:bg-green-50"
            : "border-gray-200 hover:bg-gray-50";
  const valueClass =
    accent === "red"
      ? "text-red-800"
      : accent === "orange"
        ? "text-orange-800"
        : accent === "yellow"
          ? "text-yellow-900"
          : accent === "green"
            ? "text-green-800"
            : "text-gray-800";

  return (
    <Link
      to={`/credit-control/customers?status=${encodeURIComponent(status)}`}
      className={`block rounded-xl border bg-white p-4 shadow-sm transition ${ring}`}
    >
      <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
        {label}
      </dt>
      <dd className={`mt-2 text-xl font-semibold tabular-nums ${valueClass}`}>
        {value}
      </dd>
      <p className="mt-1 text-xs text-gray-500">View customers →</p>
    </Link>
  );
}

export default function CreditControlPage() {
  const { data, loading, error, reload } = useCreditControlDashboard();
  const { customers } = useReferenceCustomers();
  const { statusCounts, loading: statusLoading } =
    useCustomerStatuses(customers);
  const {
    remindersTodayCount,
    loading: remindersLoading,
    reload: reloadReminders,
  } = useReminderEngine();
  const {
    dashboardStats: promiseStats,
    loading: promisesLoading,
    reload: reloadPromises,
  } = usePaymentPromises({ scope: "all" });
  const savedViews = useSavedViews();
  const [quickFilter, setQuickFilter] = useState<QuickFilterId>("all");

  useEffect(() => {
    if (!savedViews.defaultView) return;
    const f = savedViews.defaultView.filters;
    if (typeof f.quickFilter === "string") {
      setQuickFilter(f.quickFilter as QuickFilterId);
    }
  }, [savedViews.defaultView]);

  const applyQuickNav = (id: QuickFilterId) => {
    setQuickFilter(id);
    if (id === "critical") {
      window.location.assign(
        `/credit-control/customers?status=${encodeURIComponent("Critical")}`
      );
    } else if (id === "pending") {
      window.location.assign(
        `/credit-control/customers?status=${encodeURIComponent("Pending Customer")}`
      );
    } else if (id === "brokenPromise") {
      window.location.assign("/credit-control/workbench?promise=broken");
    } else if (id === "promiseToday") {
      window.location.assign("/credit-control/workbench?promise=today");
    } else if (id === "reminderToday") {
      window.location.assign("/credit-control/workbench");
    } else if (id === "favourite" || id === "recent" || id === "outstanding") {
      window.location.assign("/credit-control/customers");
    }
  };

  return (
    <CcPageShell>
      <div className="cc-card cc-card-static">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="cc-title">
                Credit Control Dashboard
              </h1>
              <p className="cc-subtitle">
                Read-only overview of outstanding invoices and synchronizations.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <SearchBar />
              <button
                type="button"
                onClick={() => {
                  reload();
                  reloadReminders();
                  reloadPromises();
                }}
                disabled={loading || remindersLoading || promisesLoading}
                className="cc-btn bg-white text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-60"
              >
                Refresh
              </button>
              <Link
                to="/"
                className="cc-btn bg-gray-200 text-gray-800 hover:bg-gray-300"
              >
                Back to app
              </Link>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/credit-control/import-centre"
              className="cc-btn bg-blue-600 text-white hover:bg-blue-700"
            >
              Import Canal de Vente
            </Link>
            <Link
              to="/credit-control/import-centre"
              className="cc-btn bg-blue-600 text-white hover:bg-blue-700"
            >
              Import Relevé
            </Link>
            <a
              href="#pending-customers-kpi"
              className="cc-btn bg-amber-600 text-white hover:bg-amber-700"
            >
              Pending Customers
            </a>
            <Link
              to="/credit-control/workbench"
              className="cc-btn bg-blue-600 text-white hover:bg-blue-700"
            >
              Accountant Workbench
            </Link>
            <Link
              to="/credit-control/reports"
              className="cc-btn bg-blue-600 text-white hover:bg-blue-700"
            >
              Reports
            </Link>
            <Link
              to="/credit-control/customers"
              className="cc-btn bg-blue-600 text-white hover:bg-blue-700"
            >
              Customers
            </Link>
          </div>
        </div>

        <div className="cc-card cc-card-static">
          <QuickFilterBar value={quickFilter} onChange={applyQuickNav} />
        </div>

        <SavedViews
          api={savedViews}
          currentFilters={{ quickFilter }}
          onApply={(filters) => {
            if (typeof filters.quickFilter === "string") {
              applyQuickNav(filters.quickFilter as QuickFilterId);
            }
          }}
        />

        {loading && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <CcCardSkeleton key={i} rows={1} />
            ))}
          </div>
        )}
        {error && !loading && (
          <CcErrorCard
            title="Unable to load dashboard"
            message={error}
            onRetry={reload}
          />
        )}

        {data && !loading && (
          <>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Total Outstanding Amount"
                value={formatMoney(data.totalOutstandingAmount)}
              />
              <KpiCard
                label="Total Overdue Amount"
                value={formatMoney(data.totalOverdueAmount)}
                accent="amber"
              />
              <KpiCard
                label="Outstanding Invoice Count"
                value={String(data.outstandingInvoiceCount)}
              />
              <KpiCard
                label="Overdue Invoice Count"
                value={String(data.overdueInvoiceCount)}
                accent="amber"
              />
              <KpiCard
                label="Customers with Outstanding Balances"
                value={String(data.customersWithOutstanding)}
              />
              <div id="pending-customers-kpi">
                <KpiCard
                  label="Pending Customers Count"
                  value={String(data.pendingCustomersCount)}
                  accent="amber"
                />
              </div>
              <KpiCard
                label="Last Synchronization Date"
                value={formatDateTime(data.lastSynchronizationDate)}
                accent="green"
              />
              <KpiCard
                label="Reminders Today"
                value={
                  remindersLoading ? "…" : String(remindersTodayCount)
                }
                accent="amber"
              />
            </dl>

            <div>
              <h2 className="text-sm font-semibold text-gray-800">
                Promise To Pay
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Click a card to open the Accountant Workbench filtered by
                promise status.
              </p>
              <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Link
                  to="/credit-control/workbench?promise=today"
                  className="block rounded-xl border border-gray-100 bg-white p-4 shadow-sm transition hover:bg-gray-50"
                >
                  <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    Promise Today
                  </dt>
                  <dd className="mt-2 text-xl font-semibold tabular-nums text-gray-900">
                    {promisesLoading ? "…" : promiseStats.promiseTodayCount}
                  </dd>
                  <p className="mt-1 text-xs text-gray-500">Open workbench →</p>
                </Link>
                <Link
                  to="/credit-control/workbench?promise=broken"
                  className="block rounded-xl border border-red-100 bg-white p-4 shadow-sm transition hover:bg-red-50"
                >
                  <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    Broken Promises
                  </dt>
                  <dd className="mt-2 text-xl font-semibold tabular-nums text-red-800">
                    {promisesLoading ? "…" : promiseStats.brokenPromiseCount}
                  </dd>
                  <p className="mt-1 text-xs text-gray-500">Open workbench →</p>
                </Link>
                <Link
                  to="/credit-control/workbench?promise=upcoming"
                  className="block rounded-xl border border-gray-100 bg-white p-4 shadow-sm transition hover:bg-gray-50"
                >
                  <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    Upcoming Promises
                  </dt>
                  <dd className="mt-2 text-xl font-semibold tabular-nums text-gray-900">
                    {promisesLoading
                      ? "…"
                      : promiseStats.upcomingPromiseCount}
                  </dd>
                  <p className="mt-1 text-xs text-gray-500">Open workbench →</p>
                </Link>
                <Link
                  to="/credit-control/workbench?promise=active"
                  className="block rounded-xl border border-gray-100 bg-white p-4 shadow-sm transition hover:bg-gray-50"
                >
                  <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    Total Active Promise Amount
                  </dt>
                  <dd className="mt-2 text-xl font-semibold tabular-nums text-amber-800">
                    {promisesLoading
                      ? "…"
                      : formatMoney(promiseStats.totalActivePromiseAmount)}
                  </dd>
                  <p className="mt-1 text-xs text-gray-500">Open workbench →</p>
                </Link>
              </dl>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-gray-800">
                Collection Status
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Live classification — click a card to filter the Customers list.
              </p>
              <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <StatusKpiCard
                  label="Current Customers"
                  value={statusLoading ? 0 : statusCounts.Current}
                  status="Current"
                  accent="green"
                />
                <StatusKpiCard
                  label="Due Soon"
                  value={statusLoading ? 0 : statusCounts["Due Soon"]}
                  status="Due Soon"
                  accent="yellow"
                />
                <StatusKpiCard
                  label="Overdue"
                  value={statusLoading ? 0 : statusCounts.Overdue}
                  status="Overdue"
                  accent="orange"
                />
                <StatusKpiCard
                  label="Critical"
                  value={statusLoading ? 0 : statusCounts.Critical}
                  status="Critical"
                  accent="red"
                />
                <StatusKpiCard
                  label="Pending Customers"
                  value={statusLoading ? 0 : statusCounts["Pending Customer"]}
                  status="Pending Customer"
                  accent="grey"
                />
              </dl>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                <h2 className="text-base font-semibold text-gray-900">
                  Top 10 Customers by Outstanding Balance
                </h2>
                {data.topCustomers.length === 0 ? (
                  <p className="mt-3 text-sm text-gray-500">No open invoices.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-100 text-left text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 font-medium text-gray-600">
                            Customer
                          </th>
                          <th className="px-3 py-2 font-medium text-gray-600">
                            Client Code
                          </th>
                          <th className="px-3 py-2 font-medium text-gray-600">
                            Invoices
                          </th>
                          <th className="px-3 py-2 font-medium text-gray-600">
                            Outstanding
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {data.topCustomers.map((c) => (
                          <tr key={c.key}>
                            <td className="px-3 py-2 font-medium text-gray-900">
                              {c.customerName || "—"}
                            </td>
                            <td className="px-3 py-2 text-gray-800">
                              {c.clientCode || "—"}
                            </td>
                            <td className="px-3 py-2 tabular-nums text-gray-800">
                              {c.invoiceCount}
                            </td>
                            <td className="px-3 py-2 tabular-nums text-gray-900">
                              {formatMoney(c.outstandingBalance)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                <h2 className="text-base font-semibold text-gray-900">
                  Top 10 Oldest Overdue Invoices
                </h2>
                {data.oldestOverdueInvoices.length === 0 ? (
                  <p className="mt-3 text-sm text-gray-500">No overdue invoices.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-100 text-left text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 font-medium text-gray-600">
                            Invoice
                          </th>
                          <th className="px-3 py-2 font-medium text-gray-600">
                            Customer
                          </th>
                          <th className="px-3 py-2 font-medium text-gray-600">
                            Due
                          </th>
                          <th className="px-3 py-2 font-medium text-gray-600">
                            Days
                          </th>
                          <th className="px-3 py-2 font-medium text-gray-600">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {data.oldestOverdueInvoices.map((inv) => (
                          <tr key={inv.invoiceNumber}>
                            <td className="px-3 py-2 font-medium text-gray-900">
                              {inv.invoiceNumber}
                            </td>
                            <td className="px-3 py-2 text-gray-800">
                              {inv.customerName || "—"}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-gray-800">
                              {formatDate(inv.dueDate)}
                            </td>
                            <td className="px-3 py-2 tabular-nums text-amber-800">
                              {inv.daysOverdue}
                            </td>
                            <td className="px-3 py-2 tabular-nums text-gray-900">
                              {formatMoney(inv.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
              <h2 className="text-base font-semibold text-gray-900">
                Recent Import History
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Last 10 Relevé synchronizations from{" "}
                <code className="text-xs">cc_importHistory</code>.
              </p>
              {data.recentImportHistory.length === 0 ? (
                <p className="mt-3 text-sm text-gray-500">No import history yet.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-100 text-left text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 font-medium text-gray-600">
                          When
                        </th>
                        <th className="px-3 py-2 font-medium text-gray-600">
                          Batch ID
                        </th>
                        <th className="px-3 py-2 font-medium text-gray-600">
                          File
                        </th>
                        <th className="px-3 py-2 font-medium text-gray-600">
                          Status
                        </th>
                        <th className="px-3 py-2 font-medium text-gray-600">
                          Created
                        </th>
                        <th className="px-3 py-2 font-medium text-gray-600">
                          Settled
                        </th>
                        <th className="px-3 py-2 font-medium text-gray-600">
                          Reopened
                        </th>
                        <th className="px-3 py-2 font-medium text-gray-600">
                          By
                        </th>
                        <th className="px-3 py-2 font-medium text-gray-600">
                          Duration
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {data.recentImportHistory.map((h) => (
                        <tr key={h.id}>
                          <td className="px-3 py-2 whitespace-nowrap text-gray-800">
                            {formatDateTime(h.importTimestamp)}
                          </td>
                          <td className="px-3 py-2 text-xs text-gray-700 break-all">
                            {h.importBatchId || "—"}
                          </td>
                          <td className="px-3 py-2 text-gray-800">
                            {h.fileName || "—"}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={
                                h.importStatus === "Success"
                                  ? "font-medium text-green-800"
                                  : h.importStatus === "Failed"
                                    ? "font-medium text-red-700"
                                    : "font-medium text-gray-800"
                              }
                            >
                              {h.importStatus}
                            </span>
                          </td>
                          <td className="px-3 py-2 tabular-nums text-gray-800">
                            {h.invoicesCreated}
                          </td>
                          <td className="px-3 py-2 tabular-nums text-gray-800">
                            {h.invoicesSettled}
                          </td>
                          <td className="px-3 py-2 tabular-nums text-gray-800">
                            {h.invoicesReopened}
                          </td>
                          <td className="px-3 py-2 text-gray-800">
                            {h.importedBy || "—"}
                          </td>
                          <td className="px-3 py-2 tabular-nums text-gray-800">
                            {(h.durationMs / 1000).toFixed(1)}s
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
    </CcPageShell>
  );
}
