/**
 * Workbench filters (Sprint 9) — client-side only.
 */

import type { CollectionStatus } from "../../services/customerStatusService";
import type {
  WorkbenchFiltersState,
  WorkbenchQuickFilter,
} from "../../services/workbenchService";

const STATUS_OPTIONS: CollectionStatus[] = [
  "Pending Customer",
  "Critical",
  "Overdue",
  "Due Soon",
  "Current",
];

type WorkbenchFiltersProps = {
  filters: WorkbenchFiltersState;
  documentTypes: string[];
  salespeople: string[];
  onChange: (patch: Partial<WorkbenchFiltersState>) => void;
  onClear: () => void;
  onQuickFilter: (f: WorkbenchQuickFilter) => void;
};

export default function WorkbenchFilters({
  filters,
  documentTypes,
  salespeople,
  onChange,
  onClear,
  onQuickFilter,
}: WorkbenchFiltersProps) {
  /* Sprint 14: sticky filter bar for long workbench scrolls */
  const chip = (id: WorkbenchQuickFilter, label: string) => {
    const active = filters.quickFilter === id;
    return (
      <button
        type="button"
        onClick={() => onQuickFilter(id)}
        className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
          active
            ? "bg-blue-600 text-white"
            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <section className="cc-card cc-card-static cc-sticky-filters">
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

      <div className="mt-3 flex flex-wrap gap-2">
        {chip("reminderDueToday", "Reminder Due Today")}
        {chip("dueToday", "Due Today")}
        {chip("overdue", "Overdue")}
        {chip("critical", "Critical")}
        {chip("pendingCustomer", "Pending Customer")}
        {chip("promiseToday", "Promise Today")}
        {chip("promiseTomorrow", "Promise Tomorrow")}
        {chip("brokenPromises", "Broken Promises")}
        {chip("upcomingPromises", "Upcoming Promises")}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm md:col-span-2 lg:col-span-4">
          <span className="text-gray-500">Global search</span>
          <input
            value={filters.globalSearch}
            onChange={(e) => onChange({ globalSearch: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
            placeholder="Search code, name, invoice…"
          />
        </label>

        <label className="block text-sm">
          <span className="text-gray-500">Client Code</span>
          <input
            value={filters.clientCode}
            onChange={(e) => onChange({ clientCode: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Customer Name</span>
          <input
            value={filters.customerName}
            onChange={(e) => onChange({ customerName: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Invoice Number</span>
          <input
            value={filters.invoiceNumber}
            onChange={(e) => onChange({ invoiceNumber: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Salesperson</span>
          <select
            value={filters.salesperson}
            onChange={(e) => onChange({ salesperson: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          >
            <option value="">All</option>
            {salespeople.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="text-gray-500">Collection Status</span>
          <select
            value={filters.collectionStatus}
            onChange={(e) =>
              onChange({
                collectionStatus: e.target.value as "" | CollectionStatus,
              })
            }
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          >
            <option value="">All</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Document type</span>
          <select
            value={filters.documentType}
            onChange={(e) => onChange({ documentType: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          >
            <option value="">All</option>
            {documentTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Amount min</span>
          <input
            type="number"
            value={filters.amountMin}
            onChange={(e) => onChange({ amountMin: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Amount max</span>
          <input
            type="number"
            value={filters.amountMax}
            onChange={(e) => onChange({ amountMax: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Due date from</span>
          <input
            type="date"
            value={filters.dueDateFrom}
            onChange={(e) => onChange({ dueDateFrom: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Due date to</span>
          <input
            type="date"
            value={filters.dueDateTo}
            onChange={(e) => onChange({ dueDateTo: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-800 md:col-span-2">
          <input
            type="checkbox"
            checked={filters.outstandingOnly}
            onChange={(e) => onChange({ outstandingOnly: e.target.checked })}
          />
          Outstanding only (Settled hidden by default)
        </label>
      </div>
    </section>
  );
}
