/**
 * Workbench main table (Sprint 9/14) — read-only actions; UX polish only.
 */

import { memo } from "react";
import { Link, useNavigate } from "react-router-dom";
import CollectionStatusBadge from "../customers/CollectionStatusBadge";
import { CcEmptyState } from "../ui/CcUi";
import type {
  WorkbenchPriorityLabel,
  WorkbenchRow,
  WorkbenchSortDir,
  WorkbenchSortKey,
} from "../../services/workbenchService";

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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

function customerPath(row: WorkbenchRow): string {
  const id = row.customerDocId || row.clientCode;
  return `/credit-control/customers/${encodeURIComponent(id)}`;
}

function ledgerPath(row: WorkbenchRow): string {
  return `${customerPath(row)}?invoice=${encodeURIComponent(row.invoiceNumber)}`;
}

function priorityBadgeClass(p: WorkbenchPriorityLabel): string {
  switch (p) {
    case "Pending Customer":
      return "bg-gray-200 text-gray-800";
    case "Reminder Today":
      return "bg-yellow-100 text-yellow-900";
    case "Promise Today":
      return "bg-indigo-100 text-indigo-800";
    case "Broken Promise":
      return "bg-red-100 text-red-800";
    case "Critical (90+)":
      return "bg-red-100 text-red-800";
    case "Overdue":
      return "bg-orange-100 text-orange-800";
    case "Due Today":
      return "bg-amber-100 text-amber-900";
    case "Due Soon":
      return "bg-yellow-50 text-yellow-900";
    default:
      return "bg-green-50 text-green-800";
  }
}

type WorkbenchTableProps = {
  rows: WorkbenchRow[];
  sortKey: WorkbenchSortKey;
  sortDir: WorkbenchSortDir;
  onSort: (key: WorkbenchSortKey) => void;
  page: number;
  totalPages: number;
  totalFiltered: number;
  pageSize: number;
  onPageChange: (page: number) => void;
};

function SortHeader({
  label,
  column,
  sortKey,
  sortDir,
  onSort,
}: {
  label: string;
  column: WorkbenchSortKey;
  sortKey: WorkbenchSortKey;
  sortDir: WorkbenchSortDir;
  onSort: (key: WorkbenchSortKey) => void;
}) {
  const active = sortKey === column;
  return (
    <button
      type="button"
      onClick={() => onSort(column)}
      className="inline-flex items-center gap-1 font-medium text-gray-600 hover:text-gray-900"
      aria-sort={
        active ? (sortDir === "asc" ? "ascending" : "descending") : "none"
      }
    >
      {label}
      {active ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
    </button>
  );
}

function WorkbenchTable({
  rows,
  sortKey,
  sortDir,
  onSort,
  page,
  totalPages,
  totalFiltered,
  pageSize,
  onPageChange,
}: WorkbenchTableProps) {
  const navigate = useNavigate();

  return (
    <section className="cc-card cc-card-static">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-gray-900">Invoices</h2>
        <p className="text-xs text-gray-500">
          Showing {(page - 1) * pageSize + (rows.length ? 1 : 0)}–
          {(page - 1) * pageSize + rows.length} of {totalFiltered}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="mt-4">
          <CcEmptyState
            icon="📋"
            title="No invoices match"
            description="Adjust filters or clear quick filters to see outstanding invoices."
          />
        </div>
      ) : (
        <div className="cc-table-wrap mt-4">
          <table className="cc-table">
            <thead>
              <tr>
                <th className="cc-sticky-col" scope="col">
                  <SortHeader
                    label="Priority"
                    column="priority"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                </th>
                <th scope="col">Client Code</th>
                <th scope="col">
                  <SortHeader
                    label="Customer Name"
                    column="customer"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                </th>
                <th scope="col">
                  <SortHeader
                    label="Invoice Number"
                    column="invoice"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                </th>
                <th scope="col">Document Type</th>
                <th scope="col">Invoice Date</th>
                <th scope="col">
                  <SortHeader
                    label="Due Date"
                    column="dueDate"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                </th>
                <th scope="col">
                  <SortHeader
                    label="Days Outstanding"
                    column="daysOutstanding"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                </th>
                <th scope="col">
                  <SortHeader
                    label="Reminder Date"
                    column="reminderDate"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                </th>
                <th scope="col">
                  <SortHeader
                    label="Amount"
                    column="amount"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                </th>
                <th scope="col">Collection Status</th>
                <th scope="col">Salesperson</th>
                <th scope="col">Last Activity</th>
                <th scope="col">Last Contact</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={`${r.clientCode}-${r.invoiceNumber}`}
                  className="cursor-pointer"
                  onClick={() => navigate(ledgerPath(r))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") navigate(ledgerPath(r));
                  }}
                  tabIndex={0}
                  aria-label={`Open ledger for invoice ${r.invoiceNumber}`}
                >
                  <td className="cc-sticky-col">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${priorityBadgeClass(r.priority)}`}
                    >
                      {r.priorityRank}. {r.priority}
                    </span>
                  </td>
                  <td>
                    <Link
                      to={customerPath(r)}
                      className="font-medium text-blue-700 hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {r.clientCode || "—"}
                    </Link>
                  </td>
                  <td>
                    <Link
                      to={customerPath(r)}
                      className="text-blue-700 hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {r.customerName || "—"}
                    </Link>
                  </td>
                  <td className="font-medium text-gray-900">
                    {r.invoiceNumber}
                  </td>
                  <td className="text-gray-700">{r.documentType || "—"}</td>
                  <td className="text-gray-700">
                    {formatDate(r.invoiceDate)}
                  </td>
                  <td className="text-gray-700">{formatDate(r.dueDate)}</td>
                  <td className="tabular-nums text-gray-700">
                    {r.daysOutstanding}
                  </td>
                  <td className="text-gray-700">
                    {formatDate(r.reminderDate)}
                  </td>
                  <td className="tabular-nums font-medium text-gray-900">
                    {formatMoney(r.amount)}
                  </td>
                  <td>
                    <CollectionStatusBadge status={r.collectionStatus} />
                  </td>
                  <td className="text-gray-700">{r.salesperson || "—"}</td>
                  <td className="text-gray-700">{r.lastActivity || "—"}</td>
                  <td className="text-gray-700">
                    {formatDate(r.lastContactDate)}
                  </td>
                  <td>
                    <div
                      className="flex flex-wrap gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Link
                        to={customerPath(r)}
                        className="rounded bg-gray-100 px-2 py-1 text-xs font-medium text-gray-800 hover:bg-gray-200"
                      >
                        Open Customer
                      </Link>
                      <Link
                        to={ledgerPath(r)}
                        className="rounded bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800 hover:bg-blue-100"
                      >
                        Jump to Ledger
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="cc-btn bg-gray-100 text-gray-800 hover:bg-gray-200 disabled:opacity-50"
          aria-label="Previous page"
        >
          Previous
        </button>
        <span className="text-sm text-gray-600">
          Page {page} of {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="cc-btn bg-gray-100 text-gray-800 hover:bg-gray-200 disabled:opacity-50"
          aria-label="Next page"
        >
          Next
        </button>
      </div>
    </section>
  );
}

export default memo(WorkbenchTable);
