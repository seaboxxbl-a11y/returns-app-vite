/**
 * Reports page filters (Sprint 12).
 */

import type { ReportsFilters } from "../../services/reportsService";

type ReportsFiltersProps = {
  filters: ReportsFilters;
  customerOptions: string[];
  clientCodeOptions: string[];
  onChange: (patch: Partial<ReportsFilters>) => void;
  onClear: () => void;
};

export default function ReportsFilters({
  filters,
  customerOptions,
  clientCodeOptions,
  onChange,
  onClear,
}: ReportsFiltersProps) {
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-gray-900">Filters</h2>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-200"
        >
          Clear filters
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm">
          <span className="text-gray-500">Date from</span>
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => onChange({ dateFrom: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Date to</span>
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => onChange({ dateTo: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Customer</span>
          <input
            list="reports-customer-options"
            value={filters.customerName}
            onChange={(e) => onChange({ customerName: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
            placeholder="Customer name"
          />
          <datalist id="reports-customer-options">
            {customerOptions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Client Code</span>
          <input
            list="reports-client-code-options"
            value={filters.clientCode}
            onChange={(e) => onChange({ clientCode: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
            placeholder="Client code"
          />
          <datalist id="reports-client-code-options">
            {clientCodeOptions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap gap-4 text-sm text-gray-800">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={filters.outstandingOnly}
            onChange={(e) => onChange({ outstandingOnly: e.target.checked })}
          />
          Outstanding only
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={filters.criticalOnly}
            onChange={(e) => onChange({ criticalOnly: e.target.checked })}
          />
          Critical only
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={filters.pendingCustomersOnly}
            onChange={(e) =>
              onChange({ pendingCustomersOnly: e.target.checked })
            }
          />
          Pending Customers
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={filters.brokenPromisesOnly}
            onChange={(e) =>
              onChange({ brokenPromisesOnly: e.target.checked })
            }
          />
          Broken Promises
        </label>
      </div>
    </section>
  );
}
