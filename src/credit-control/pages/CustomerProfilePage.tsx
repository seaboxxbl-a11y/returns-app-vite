/**
 * Credit Control → Customer Account / Profile with Promises (Sprint 11).
 */

import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import CollectionStatusBadge from "../components/customers/CollectionStatusBadge";
import CollectionTimeline from "../components/customers/CollectionTimeline";
import CustomerAccountLedger from "../components/customers/CustomerAccountLedger";
import PaymentPromisesPanel from "../components/customers/PaymentPromisesPanel";
import ReminderSettingsPanel from "../components/customers/ReminderSettingsPanel";
import SearchBar from "../components/search/SearchBar";
import {
  CcCardSkeleton,
  CcErrorCard,
  CcPageShell,
  CcTableSkeleton,
} from "../components/ui/CcUi";
import { useCustomerAccount } from "../hooks/useCustomerAccount";
import { useCustomerStatus } from "../hooks/useCustomerStatus";
import { useFavouriteCustomers } from "../hooks/useFavouriteCustomers";
import { usePaymentPromises } from "../hooks/usePaymentPromises";
import { useRecentCustomers } from "../hooks/useRecentCustomers";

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
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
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
  accent?: "default" | "amber" | "green" | "red";
};

function KpiCard({ label, value, accent = "default" }: KpiProps) {
  const valueClass =
    accent === "amber"
      ? "text-amber-800"
      : accent === "green"
        ? "text-green-800"
        : accent === "red"
          ? "text-red-800"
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

type ProfileTab =
  | "profile"
  | "ledger"
  | "reminders"
  | "timeline"
  | "promises";

const TAB_VALUES: ProfileTab[] = [
  "profile",
  "ledger",
  "reminders",
  "timeline",
  "promises",
];

function parseTab(raw: string | null): ProfileTab {
  if (raw && TAB_VALUES.includes(raw as ProfileTab)) return raw as ProfileTab;
  return "profile";
}

export default function CustomerProfilePage() {
  const { customerId: rawId } = useParams<{ customerId: string }>();
  const customerId = rawId ? decodeURIComponent(rawId) : "";
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, loading, error } = useCustomerAccount(customerId);
  const [tab, setTab] = useState<ProfileTab>(() =>
    parseTab(searchParams.get("tab"))
  );
  const favourites = useFavouriteCustomers();
  const { pushRecent } = useRecentCustomers();

  useEffect(() => {
    setTab(parseTab(searchParams.get("tab")));
  }, [searchParams]);

  useEffect(() => {
    if (searchParams.get("invoice")) {
      setTab("ledger");
    }
  }, [searchParams]);

  useEffect(() => {
    if (!data?.customer) return;
    pushRecent({
      clientCode: data.customer.clientCode,
      customerName: data.customer.customerName,
      customerDocId: data.customer.id || customerId,
    });
  }, [data?.customer, customerId, pushRecent]);

  const selectTab = (id: ProfileTab) => {
    setTab(id);
    const next = new URLSearchParams(searchParams);
    if (id === "profile") next.delete("tab");
    else next.set("tab", id);
    setSearchParams(next, { replace: true });
  };

  const statusInvoices = useMemo(
    () =>
      (data?.invoices ?? []).map((r) => ({
        invoiceNumber: r.invoiceNumber,
        amount: r.amount,
        dueDate: r.dueDate || null,
        status: r.status,
      })),
    [data?.invoices]
  );

  const timelineInvoices = useMemo(
    () =>
      (data?.invoices ?? []).map((r) => ({
        invoiceNumber: r.invoiceNumber,
        amount: r.amount,
        dueDate: r.dueDate || null,
        status: r.status,
        lastImportedAt: r.lastImportedAt ?? null,
        importBatchId: null as string | null,
      })),
    [data?.invoices]
  );

  const invoiceOptions = useMemo(
    () =>
      [...new Set((data?.invoices ?? []).map((r) => r.invoiceNumber))].sort(),
    [data?.invoices]
  );

  const { status: collectionStatus } = useCustomerStatus({
    customerName: data?.customer.customerName ?? "",
    invoices: statusInvoices,
  });

  const promiseHook = usePaymentPromises({
    customerCode: data?.customer.clientCode ?? "",
    scope: "customer",
  });

  const title =
    data?.customer.customerName ||
    data?.customer.clientCode ||
    "Customer Account";

  const tabBtn = (id: ProfileTab, label: string) => (
    <button
      type="button"
      onClick={() => selectTab(id)}
      aria-selected={tab === id}
      role="tab"
      className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
        tab === id
          ? "bg-blue-600 text-white"
          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
      }`}
    >
      {label}
    </button>
  );

  return (
    <CcPageShell className="print:bg-white">
      <div className="cc-sticky-header">
        <div className="cc-card cc-card-static">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="cc-title">{title}</h1>
                {data?.customer.clientCode && (
                  <button
                    type="button"
                    title="Toggle favourite"
                    aria-label={
                      favourites.isFavourite(data.customer.clientCode)
                        ? "Remove from favourites"
                        : "Add to favourites"
                    }
                    className={`text-2xl leading-none ${
                      favourites.isFavourite(data.customer.clientCode)
                        ? "text-amber-500"
                        : "text-gray-300 hover:text-amber-400"
                    }`}
                    onClick={() =>
                      void favourites.toggle(data.customer.clientCode)
                    }
                  >
                    ★
                  </button>
                )}
                {collectionStatus && (
                  <CollectionStatusBadge status={collectionStatus.status} />
                )}
              </div>
              <p className="cc-subtitle">
                Customer Account — profile, ledger, reminders, timeline, and
                promises.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 cc-no-print">
              <SearchBar />
              <Link
                to="/credit-control/customers"
                className="cc-btn bg-gray-200 text-gray-800 hover:bg-gray-300"
              >
                Back to Customers
              </Link>
              <Link
                to="/credit-control"
                className="cc-btn bg-gray-100 text-gray-700 hover:bg-gray-200"
              >
                Credit Control
              </Link>
            </div>
          </div>

          {!loading && !error && data && (
            <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Customer sections">
              {tabBtn("profile", "Profile")}
              {tabBtn("ledger", "Ledger")}
              {tabBtn("reminders", "Reminder Settings")}
              {tabBtn("timeline", "Timeline")}
              {tabBtn("promises", "Promises")}
            </div>
          )}
        </div>
      </div>

      {loading && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <CcCardSkeleton key={i} rows={1} />
            ))}
          </div>
          <CcTableSkeleton rows={5} cols={4} />
        </>
      )}
      {!loading && error && (
        <CcErrorCard
          title="Unable to load customer"
          message={error}
        />
      )}

      {!loading && !error && data && (
        <div className="cc-fade-in space-y-6" key={tab}>
            {collectionStatus && (
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
                <div className="cc-kpi rounded-xl border border-gray-100 bg-white p-4 shadow-sm sm:col-span-2 lg:col-span-1">
                  <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    Collection Status
                  </dt>
                  <dd className="mt-2">
                    <CollectionStatusBadge status={collectionStatus.status} />
                  </dd>
                </div>
                <KpiCard
                  label="Outstanding Amount"
                  value={formatMoney(collectionStatus.totalOutstanding)}
                />
                <KpiCard
                  label="Outstanding Invoice Count"
                  value={String(collectionStatus.outstandingInvoices)}
                />
                <KpiCard
                  label="Oldest Overdue"
                  value={
                    collectionStatus.oldestOverdueDays > 0
                      ? `${collectionStatus.oldestOverdueDays} days`
                      : "—"
                  }
                  accent="amber"
                />
                <KpiCard
                  label="Next Due Date"
                  value={
                    collectionStatus.nextDueDate
                      ? new Date(
                          collectionStatus.nextDueDate
                        ).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"
                  }
                />
              </dl>
            )}

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Outstanding Promise Amount"
                value={formatMoney(
                  promiseHook.customerKpis.outstandingPromiseAmount
                )}
              />
              <KpiCard
                label="Next Promise Date"
                value={formatDate(promiseHook.customerKpis.nextPromiseDate)}
              />
              <KpiCard
                label="Broken Promise Count"
                value={String(promiseHook.customerKpis.brokenPromiseCount)}
                accent="red"
              />
              <KpiCard
                label="Active Promise Count"
                value={String(promiseHook.customerKpis.activePromiseCount)}
              />
            </dl>

            {tab === "profile" && (
              <>
                <section className="cc-card cc-card-static">
                  <h2 className="text-lg font-semibold text-gray-900">
                    Customer Information
                  </h2>
                  <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <dt className="text-sm text-gray-500">Client Code</dt>
                      <dd className="mt-0.5 text-sm font-medium text-gray-900">
                        {data.customer.clientCode || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-gray-500">Customer Name</dt>
                      <dd className="mt-0.5 text-sm font-medium text-gray-900">
                        {data.customer.customerName || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-gray-500">Salesperson</dt>
                      <dd className="mt-0.5 text-sm font-medium text-gray-900">
                        {data.customer.salesperson || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-gray-500">Category</dt>
                      <dd className="mt-0.5 text-sm font-medium text-gray-900">
                        {data.customer.category || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-gray-500">Credit Terms</dt>
                      <dd className="mt-0.5 text-sm font-medium text-gray-900">
                        {data.customer.creditTerms || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-gray-500">BRN</dt>
                      <dd className="mt-0.5 text-sm font-medium text-gray-900">
                        {data.customer.brn || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-gray-500">VAT Number</dt>
                      <dd className="mt-0.5 text-sm font-medium text-gray-900">
                        {data.customer.vatNumber || "—"}
                      </dd>
                    </div>
                  </dl>
                </section>

                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <KpiCard
                    label="Current Balance"
                    value={formatMoney(data.summary.currentBalance)}
                  />
                  <KpiCard
                    label="Outstanding Balance"
                    value={formatMoney(data.summary.outstandingBalance)}
                  />
                  <KpiCard
                    label="Overdue Balance"
                    value={formatMoney(data.summary.overdueBalance)}
                    accent="amber"
                  />
                  <KpiCard
                    label="Open Invoices"
                    value={String(data.summary.openInvoiceCount)}
                  />
                  <KpiCard
                    label="Settled Invoices"
                    value={String(data.summary.settledInvoiceCount)}
                    accent="green"
                  />
                  <KpiCard
                    label="Pending Customer Invoices"
                    value={String(data.summary.pendingCustomerInvoiceCount)}
                    accent="amber"
                  />
                  <KpiCard
                    label="Last Synchronization Date"
                    value={formatDateTime(data.summary.lastSynchronizationDate)}
                    accent="green"
                  />
                </dl>
              </>
            )}

            {tab === "ledger" && (
              <CustomerAccountLedger invoices={data.invoices} />
            )}

            {tab === "reminders" && (
              <ReminderSettingsPanel clientCode={data.customer.clientCode} />
            )}

            {tab === "timeline" && (
              <CollectionTimeline
                clientCode={data.customer.clientCode}
                customerName={data.customer.customerName}
                invoices={timelineInvoices}
                active={tab === "timeline"}
              />
            )}

            {tab === "promises" && (
              <PaymentPromisesPanel
                customerCode={data.customer.clientCode}
                customerName={data.customer.customerName}
                invoiceOptions={invoiceOptions}
                api={promiseHook}
              />
            )}
        </div>
      )}
    </CcPageShell>
  );
}
