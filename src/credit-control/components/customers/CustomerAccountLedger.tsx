/**
 * Customer Account ledger table — search, filter, sort, pagination (Sprint 6).
 * Read-only UI.
 */

import { useMemo, useState } from "react";
import type { CustomerAccountLedgerRow } from "../../services/customerAccountService";
import type { InvoiceStatus } from "../../types";
import { CcEmptyState } from "../ui/CcUi";

const PAGE_SIZE = 25;

type SortKey = "dueDate" | "amount";
type SortDir = "asc" | "desc";

type CustomerAccountLedgerProps = {
  invoices: CustomerAccountLedgerRow[];
};

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function CustomerAccountLedger({
  invoices,
}: CustomerAccountLedgerProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | InvoiceStatus>("");
  const [sortKey, setSortKey] = useState<SortKey>("dueDate");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let rows = invoices.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.invoiceNumber.toLowerCase().includes(q) ||
        r.documentType.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    });

    rows = [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "dueDate") {
        cmp = (a.dueDate || "").localeCompare(b.dueDate || "");
      } else {
        cmp = a.amount - b.amount;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return rows;
  }, [invoices, search, statusFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "amount" ? "desc" : "desc");
    }
    setPage(1);
  };

  const sortLabel = (key: SortKey) => {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " ↑" : " ↓";
  };

  return (
    <section className="cc-card cc-card-static print:break-inside-avoid">
      <h2 className="text-base font-semibold text-gray-900">Invoice Ledger</h2>
      <p className="mt-1 text-xs text-gray-500">
        Invoices for this Client Code from{" "}
        <code className="text-xs">cc_invoices</code> (read only).
      </p>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end cc-no-print">
        <div className="min-w-[12rem] flex-1">
          <label className="block text-xs font-medium text-gray-600">
            Search invoices
          </label>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Invoice number, type, status…"
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as "" | InvoiceStatus);
              setPage(1);
            }}
            className="mt-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          >
            <option value="">All</option>
            <option value="Outstanding">Outstanding</option>
            <option value="Settled">Settled</option>
            <option value="Pending Customer">Pending Customer</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4">
          <CcEmptyState
            icon="📄"
            title="No invoices"
            description={
              invoices.length === 0
                ? "This customer has no invoices in Credit Control yet."
                : "No invoices match your search or status filter."
            }
            actionLabel={
              search || statusFilter
                ? "Clear search"
                : undefined
            }
            onAction={
              search || statusFilter
                ? () => {
                    setSearch("");
                    setStatusFilter("");
                    setPage(1);
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-4 cc-table-wrap">
            <table className="cc-table">
              <thead>
                <tr>
                  <th className="cc-sticky-col" scope="col">
                    Invoice Number
                  </th>
                  <th scope="col">Document Type</th>
                  <th scope="col">Invoice Date</th>
                  <th scope="col">
                    <button
                      type="button"
                      onClick={() => toggleSort("dueDate")}
                      className="font-medium text-gray-600 hover:text-gray-900"
                    >
                      Due Date{sortLabel("dueDate")}
                    </button>
                  </th>
                  <th scope="col">
                    <button
                      type="button"
                      onClick={() => toggleSort("amount")}
                      className="font-medium text-gray-600 hover:text-gray-900"
                    >
                      Amount{sortLabel("amount")}
                    </button>
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">Days Overdue</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r) => (
                  <tr
                    key={r.invoiceNumber}
                    className={r.isOverdue ? "bg-amber-50/80" : undefined}
                  >
                    <td className="cc-sticky-col font-medium text-gray-900">
                      {r.invoiceNumber || "—"}
                    </td>
                    <td className="text-gray-800">
                      {r.documentType || "—"}
                    </td>
                    <td className="whitespace-nowrap text-gray-800">
                      {formatDate(r.invoiceDate)}
                    </td>
                    <td
                      className={`whitespace-nowrap ${
                        r.isOverdue
                          ? "font-medium text-amber-900"
                          : "text-gray-800"
                      }`}
                    >
                      {formatDate(r.dueDate)}
                    </td>
                    <td className="tabular-nums text-gray-900">
                      {formatMoney(r.amount)}
                    </td>
                    <td>
                      <span
                        className={
                          r.status === "Settled"
                            ? "text-green-800"
                            : r.status === "Pending Customer"
                              ? "text-amber-800"
                              : r.isOverdue
                                ? "font-medium text-amber-900"
                                : "text-gray-800"
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                    <td
                      className={`tabular-nums ${
                        r.daysOverdue > 0
                          ? "font-medium text-amber-900"
                          : "text-gray-500"
                      }`}
                    >
                      {r.daysOverdue > 0 ? r.daysOverdue : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
            <p>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg bg-white px-3 py-1.5 font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50"
              >
                Previous
              </button>
              <span className="px-2 py-1.5">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg bg-white px-3 py-1.5 font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
