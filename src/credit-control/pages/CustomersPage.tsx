import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import CollectionStatusBadge from "../components/customers/CollectionStatusBadge";
import CustomerFilters from "../components/customers/CustomerFilters";
import CustomerPagination from "../components/customers/CustomerPagination";
import CustomerTable from "../components/customers/CustomerTable";
import QuickFilterBar, {
  type QuickFilterId,
} from "../components/search/QuickFilterBar";
import SearchBar from "../components/search/SearchBar";
import {
  CcErrorCard,
  CcPageShell,
  CcTableSkeleton,
} from "../components/ui/CcUi";
import { useCustomerStatuses } from "../hooks/useCustomerStatus";
import { useFavouriteCustomers } from "../hooks/useFavouriteCustomers";
import { usePaymentPromises } from "../hooks/usePaymentPromises";
import { useRecentCustomers } from "../hooks/useRecentCustomers";
import { useReferenceCustomers } from "../hooks/useReferenceCustomers";
import {
  COLLECTION_STATUS_SORT_ORDER,
  statusIndexKey,
  type CollectionStatus,
} from "../services/customerStatusService";
import {
  displayPromiseStatus,
  getPromisesToday,
} from "../services/paymentPromiseService";
import { runReminderEngine } from "../services/reminderService";

const PAGE_SIZE = 50;

const STATUS_VALUES: CollectionStatus[] = [
  "Pending Customer",
  "Critical",
  "Overdue",
  "Due Soon",
  "Current",
];

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" })
  );
}

function parseStatusParam(raw: string | null): "" | CollectionStatus {
  if (!raw) return "";
  return STATUS_VALUES.includes(raw as CollectionStatus)
    ? (raw as CollectionStatus)
    : "";
}

/**
 * Credit Control → Customers (Sprint 13 productivity UX).
 */
export default function CustomersPage() {
  const { customers, loading, error } = useReferenceCustomers();
  const { statusByKey, loading: statusLoading } = useCustomerStatuses(customers);
  const favourites = useFavouriteCustomers();
  const { recent } = useRecentCustomers();
  const promisesApi = usePaymentPromises({ scope: "all" });
  const [searchParams, setSearchParams] = useSearchParams();

  const [clientCodeQuery, setClientCodeQuery] = useState("");
  const [customerNameQuery, setCustomerNameQuery] = useState("");
  const [category, setCategory] = useState("");
  const [salesperson, setSalesperson] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | CollectionStatus>(() =>
    parseStatusParam(searchParams.get("status"))
  );
  const [sortByStatus, setSortByStatus] = useState(false);
  const [quickFilter, setQuickFilter] = useState<QuickFilterId>("all");
  const [reminderTodayCodes, setReminderTodayCodes] = useState<Set<string>>(
    new Set()
  );
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fromUrl = parseStatusParam(searchParams.get("status"));
    setStatusFilter(fromUrl);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    if (quickFilter !== "reminderToday") return;
    let cancelled = false;
    void (async () => {
      try {
        const items = await runReminderEngine({ todayOnly: true });
        if (!cancelled) {
          setReminderTodayCodes(
            new Set(items.map((i) => i.clientCode.trim()).filter(Boolean))
          );
        }
      } catch {
        if (!cancelled) setReminderTodayCodes(new Set());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [quickFilter]);

  const categories = useMemo(
    () => uniqueSorted(customers.map((c) => c.category)),
    [customers]
  );
  const salespeople = useMemo(
    () => uniqueSorted(customers.map((c) => c.salesperson)),
    [customers]
  );

  const promiseTodayCodes = useMemo(
    () =>
      new Set(
        getPromisesToday(promisesApi.promises).map((p) => p.customerCode.trim())
      ),
    [promisesApi.promises]
  );
  const brokenPromiseCodes = useMemo(
    () =>
      new Set(
        promisesApi.promises
          .filter((p) => displayPromiseStatus(p) === "Broken")
          .map((p) => p.customerCode.trim())
      ),
    [promisesApi.promises]
  );
  const recentCodes = useMemo(
    () => new Set(recent.map((r) => r.clientCode.trim()).filter(Boolean)),
    [recent]
  );

  const filtered = useMemo(() => {
    const codeQ = clientCodeQuery.trim().toLowerCase();
    const nameQ = customerNameQuery.trim().toLowerCase();

    let rows = customers.filter((c) => {
      if (codeQ && !(c.clientCode || "").toLowerCase().includes(codeQ)) {
        return false;
      }
      if (nameQ && !(c.customerName || "").toLowerCase().includes(nameQ)) {
        return false;
      }
      if (category && c.category !== category) return false;
      if (salesperson && c.salesperson !== salesperson) return false;
      if (statusFilter) {
        const st = statusByKey.get(
          statusIndexKey(c.clientCode, c.customerName)
        );
        if (!st || st.status !== statusFilter) return false;
      }

      const st = statusByKey.get(
        statusIndexKey(c.clientCode, c.customerName)
      );
      const code = (c.clientCode || "").trim();

      if (quickFilter === "critical" && st?.status !== "Critical") return false;
      if (quickFilter === "pending" && st?.status !== "Pending Customer") {
        return false;
      }
      if (quickFilter === "outstanding") {
        if (!st || st.outstandingInvoices <= 0) return false;
      }
      if (quickFilter === "favourite" && !favourites.isFavourite(code)) {
        return false;
      }
      if (quickFilter === "recent" && !recentCodes.has(code)) return false;
      if (quickFilter === "reminderToday" && !reminderTodayCodes.has(code)) {
        return false;
      }
      if (quickFilter === "promiseToday" && !promiseTodayCodes.has(code)) {
        return false;
      }
      if (quickFilter === "brokenPromise" && !brokenPromiseCodes.has(code)) {
        return false;
      }

      return true;
    });

    rows = [...rows].sort((a, b) => {
      const fa = favourites.isFavourite(a.clientCode) ? 0 : 1;
      const fb = favourites.isFavourite(b.clientCode) ? 0 : 1;
      if (fa !== fb) return fa - fb;

      if (sortByStatus) {
        const sa = statusByKey.get(
          statusIndexKey(a.clientCode, a.customerName)
        );
        const sb = statusByKey.get(
          statusIndexKey(b.clientCode, b.customerName)
        );
        const oa = sa ? COLLECTION_STATUS_SORT_ORDER[sa.status] : 99;
        const ob = sb ? COLLECTION_STATUS_SORT_ORDER[sb.status] : 99;
        if (oa !== ob) return oa - ob;
      }
      return (a.customerName || "").localeCompare(b.customerName || "", undefined, {
        sensitivity: "base",
      });
    });

    return rows;
  }, [
    customers,
    clientCodeQuery,
    customerNameQuery,
    category,
    salesperson,
    statusFilter,
    statusByKey,
    sortByStatus,
    quickFilter,
    favourites.favouriteCodes,
    recentCodes,
    reminderTodayCodes,
    promiseTodayCodes,
    brokenPromiseCodes,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const applyStatusFilter = (v: "" | CollectionStatus) => {
    setStatusFilter(v);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (v) next.set("status", v);
    else next.delete("status");
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setClientCodeQuery("");
    setCustomerNameQuery("");
    setCategory("");
    setSalesperson("");
    applyStatusFilter("");
    setSortByStatus(false);
    setQuickFilter("all");
    setPage(1);
  };

  return (
    <CcPageShell>
      <div className="cc-card cc-card-static">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="cc-title">Customers</h1>
            <p className="cc-subtitle">
              Canal de Vente reference customers (read only) with live
              collection status.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <SearchBar />
            <Link
              to="/credit-control"
              className="cc-btn bg-gray-200 text-gray-800 hover:bg-gray-300"
            >
              Dashboard
            </Link>
            <Link
              to="/credit-control/workbench"
              className="cc-btn bg-blue-600 text-white hover:bg-blue-700"
            >
              Workbench
            </Link>
            <Link
              to="/credit-control/reports"
              className="cc-btn bg-gray-200 text-gray-800 hover:bg-gray-300"
            >
              Reports
            </Link>
          </div>
        </div>

        <div className="mt-4">
          <QuickFilterBar
            value={quickFilter}
            onChange={(id) => {
              setQuickFilter(id);
              setPage(1);
            }}
          />
        </div>

        <div className="mt-6">
          <CustomerFilters
            clientCodeQuery={clientCodeQuery}
            customerNameQuery={customerNameQuery}
            category={category}
            salesperson={salesperson}
            statusFilter={statusFilter}
            categories={categories}
            salespeople={salespeople}
            onClientCodeChange={(v) => {
              setClientCodeQuery(v);
              setPage(1);
            }}
            onCustomerNameChange={(v) => {
              setCustomerNameQuery(v);
              setPage(1);
            }}
            onCategoryChange={(v) => {
              setCategory(v);
              setPage(1);
            }}
            onSalespersonChange={(v) => {
              setSalesperson(v);
              setPage(1);
            }}
            onStatusChange={applyStatusFilter}
            onClear={clearFilters}
          />
          <div className="mt-3">
            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={sortByStatus}
                onChange={(e) => {
                  setSortByStatus(e.target.checked);
                  setPage(1);
                }}
              />
              Sort by collection status (Critical first)
            </label>
          </div>
        </div>
      </div>

      <div className="cc-card cc-card-static">
        {(loading || statusLoading) && <CcTableSkeleton rows={8} cols={6} />}
        {!loading && error && (
          <CcErrorCard
            title="Unable to load customers"
            message={error}
          />
        )}
        {!loading && !statusLoading && !error && (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-gray-500">
                {filtered.length} customer
                {filtered.length === 1 ? "" : "s"}
                {filtered.length !== customers.length
                  ? ` (of ${customers.length} total)`
                  : ""}
                {statusFilter ? (
                  <>
                    {" · "}
                    <CollectionStatusBadge status={statusFilter} />
                  </>
                ) : null}
                {" · favourites first"}
              </p>
            </div>
            <CustomerTable
              customers={pageRows}
              statusByKey={statusByKey}
              isFavourite={favourites.isFavourite}
              onToggleFavourite={(code) => void favourites.toggle(code)}
              onClearFilters={clearFilters}
            />
            <CustomerPagination
              page={safePage}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </CcPageShell>
  );
}
