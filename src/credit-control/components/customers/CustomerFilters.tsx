import type { CollectionStatus } from "../../services/customerStatusService";

type CustomerFiltersProps = {
  clientCodeQuery: string;
  customerNameQuery: string;
  category: string;
  salesperson: string;
  statusFilter: "" | CollectionStatus;
  categories: string[];
  salespeople: string[];
  onClientCodeChange: (value: string) => void;
  onCustomerNameChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onSalespersonChange: (value: string) => void;
  onStatusChange: (value: "" | CollectionStatus) => void;
  onClear: () => void;
};

/**
 * Search + filter controls for the Customers list (client-side only).
 */
export default function CustomerFilters({
  clientCodeQuery,
  customerNameQuery,
  category,
  salesperson,
  statusFilter,
  categories,
  salespeople,
  onClientCodeChange,
  onCustomerNameChange,
  onCategoryChange,
  onSalespersonChange,
  onStatusChange,
  onClear,
}: CustomerFiltersProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <label className="block text-sm">
        <span className="text-gray-500">Client Code</span>
        <input
          type="search"
          value={clientCodeQuery}
          onChange={(e) => onClientCodeChange(e.target.value)}
          placeholder="Search code…"
          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400"
        />
      </label>
      <label className="block text-sm">
        <span className="text-gray-500">Customer Name</span>
        <input
          type="search"
          value={customerNameQuery}
          onChange={(e) => onCustomerNameChange(e.target.value)}
          placeholder="Search name…"
          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400"
        />
      </label>
      <label className="block text-sm">
        <span className="text-gray-500">Category</span>
        <select
          value={category}
          onChange={(e) => onCategoryChange(e.target.value)}
          className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="text-gray-500">Salesperson</span>
        <select
          value={salesperson}
          onChange={(e) => onSalespersonChange(e.target.value)}
          className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400"
        >
          <option value="">All salespeople</option>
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
          value={statusFilter}
          onChange={(e) =>
            onStatusChange(e.target.value as "" | CollectionStatus)
          }
          className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-400"
        >
          <option value="">All statuses</option>
          <option value="Pending Customer">Pending Customer</option>
          <option value="Critical">Critical</option>
          <option value="Overdue">Overdue</option>
          <option value="Due Soon">Due Soon</option>
          <option value="Current">Current</option>
        </select>
      </label>
      <div className="flex items-end">
        <button
          type="button"
          onClick={onClear}
          className="w-full rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-200"
        >
          Clear filters
        </button>
      </div>
    </div>
  );
}
