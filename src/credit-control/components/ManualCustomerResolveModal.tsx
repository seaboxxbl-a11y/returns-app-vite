/**
 * Preview-only customer picker for unmatched Relevé invoices (Sprint 3.4).
 * Reads cc_referenceCustomers only. Never writes to Firestore.
 */

import { useEffect, useMemo, useState } from "react";
import { useReferenceCustomers } from "../hooks/useReferenceCustomers";
import type { ReferenceCustomer } from "../types";
import type {
  ReleveCompteMatchRow,
  ReleveManualResolution,
} from "../types/releveCompteImport";

type ManualCustomerResolveModalProps = {
  open: boolean;
  invoice: ReleveCompteMatchRow | null;
  /** Current session assignment for this invoice, if any. */
  currentResolution: ReleveManualResolution | null;
  onClose: () => void;
  onAssign: (resolution: ReleveManualResolution) => void;
  onClear: () => void;
};

function matchesQuery(c: ReferenceCustomer, q: string): boolean {
  if (!q) return true;
  const hay = `${c.clientCode} ${c.customerName} ${c.prenom}`.toLowerCase();
  return hay.includes(q);
}

export default function ManualCustomerResolveModal({
  open,
  invoice,
  currentResolution,
  onClose,
  onAssign,
  onClear,
}: ManualCustomerResolveModalProps) {
  const { customers, loading, error } = useReferenceCustomers();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelectedId(
      currentResolution?.kind === "existing_customer"
        ? currentResolution.referenceCustomerId
        : null
    );
  }, [
    open,
    currentResolution,
    invoice?.invoiceNumber,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = !q
      ? customers
      : customers.filter((c) => matchesQuery(c, q));
    return list
      .slice()
      .sort((a, b) =>
        a.clientCode.localeCompare(b.clientCode, undefined, {
          sensitivity: "base",
          numeric: true,
        })
      )
      .slice(0, 100);
  }, [customers, query]);

  if (!open || !invoice) return null;

  const existingResolution =
    currentResolution?.kind === "existing_customer" ? currentResolution : null;

  const selected =
    customers.find((c) => c.id === selectedId) ??
    (existingResolution && existingResolution.referenceCustomerId === selectedId
      ? ({
          id: existingResolution.referenceCustomerId,
          clientCode: existingResolution.clientCode,
          customerName: existingResolution.customerName,
          prenom: existingResolution.prenom,
          salesperson: existingResolution.salesperson,
          category: existingResolution.category,
          lastUpdated: null,
        } satisfies ReferenceCustomer)
      : null);

  const handleAssign = () => {
    if (!selected) return;
    onAssign({
      kind: "existing_customer",
      invoiceNumber: invoice.invoiceNumber,
      rowNumber: invoice.rowNumber,
      referenceCustomerId: selected.id,
      clientCode: selected.clientCode,
      customerName: selected.customerName,
      prenom: selected.prenom,
      salesperson: selected.salesperson,
      category: selected.category,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-resolve-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-gray-100 px-5 py-4">
          <h3
            id="manual-resolve-title"
            className="text-base font-semibold text-gray-900"
          >
            Resolve unmatched invoice — Assign Existing Customer
          </h3>
          <p className="mt-1 text-sm text-gray-600">
            Invoice{" "}
            <span className="font-medium text-gray-900">
              {invoice.invoiceNumber || "—"}
            </span>
            {invoice.customerName ? (
              <>
                {" "}
                · Relevé name:{" "}
                <span className="text-gray-800">{invoice.customerName}</span>
              </>
            ) : null}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Search <code className="text-xs">cc_referenceCustomers</code> only.
            Assignment stays in this Preview session — no Firestore writes.
          </p>
        </div>

        <div className="border-b border-gray-100 px-5 py-3">
          <label className="block text-xs font-medium text-gray-600">
            Search by Client Code, Customer Name, or Prénom
          </label>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type to filter…"
            autoFocus
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 outline-none ring-blue-500 focus:ring-2"
          />
        </div>

        <div className="min-h-0 flex-1 overflow-auto px-5 py-3">
          {loading && (
            <p className="text-sm text-gray-500">Loading customers…</p>
          )}
          {error && (
            <p className="text-sm text-red-700">
              Failed to load customers: {error}
            </p>
          )}
          {!loading && !error && filtered.length === 0 && (
            <p className="text-sm text-gray-500">No customers match this search.</p>
          )}
          {!loading && !error && filtered.length > 0 && (
            <table className="min-w-full divide-y divide-gray-100 text-left text-sm">
              <thead className="sticky top-0 bg-gray-50">
                <tr>
                  <th className="px-2 py-2 font-medium text-gray-600"> </th>
                  <th className="px-2 py-2 font-medium text-gray-600">
                    Client Code
                  </th>
                  <th className="px-2 py-2 font-medium text-gray-600">
                    Customer Name
                  </th>
                  <th className="px-2 py-2 font-medium text-gray-600">Prénom</th>
                  <th className="px-2 py-2 font-medium text-gray-600">
                    Salesperson
                  </th>
                  <th className="px-2 py-2 font-medium text-gray-600">
                    Category
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((c) => {
                  const isSelected = c.id === selectedId;
                  return (
                    <tr
                      key={c.id}
                      className={
                        isSelected
                          ? "cursor-pointer bg-blue-50"
                          : "cursor-pointer hover:bg-gray-50"
                      }
                      onClick={() => setSelectedId(c.id)}
                    >
                      <td className="px-2 py-2">
                        <input
                          type="radio"
                          name="manual-customer"
                          checked={isSelected}
                          onChange={() => setSelectedId(c.id)}
                          aria-label={`Select ${c.clientCode}`}
                        />
                      </td>
                      <td className="px-2 py-2 font-medium text-gray-900">
                        {c.clientCode || "—"}
                      </td>
                      <td className="px-2 py-2 text-gray-800">
                        {c.customerName || "—"}
                      </td>
                      <td className="px-2 py-2 text-gray-800">
                        {c.prenom || "—"}
                      </td>
                      <td className="px-2 py-2 text-gray-800">
                        {c.salesperson || "—"}
                      </td>
                      <td className="px-2 py-2 text-gray-800">
                        {c.category || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {!loading && customers.length > 100 && query.trim() === "" && (
            <p className="mt-2 text-xs text-gray-500">
              Showing first 100 of {customers.length}. Type to narrow results.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-5 py-4">
          <button
            type="button"
            onClick={onClear}
            disabled={!existingResolution}
            className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear selection
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300"
            >
              Close without saving
            </button>
            <button
              type="button"
              onClick={handleAssign}
              disabled={!selected}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Assign
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
