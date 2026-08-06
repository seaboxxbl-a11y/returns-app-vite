/**
 * Executive filter fields — shared by drawer (desktop) and mobile sheet.
 * UI only; filter logic unchanged (draft / apply / clear contracts).
 */

import type {
  ExecutiveDashboardFilters,
  ExecutiveDatePreset,
  ExecutiveComparisonMode,
  ExecutiveFilterOptions,
} from "../../services/executiveDashboardService";
import { useAnalyticsLabels } from "../../labels/useAnalyticsLabels";

const PRESETS: { id: ExecutiveDatePreset; label: string }[] = [
  { id: "all", label: "All Data" },
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "thisWeek", label: "This Week" },
  { id: "lastWeek", label: "Last Week" },
  { id: "thisMonth", label: "This Month" },
  { id: "lastMonth", label: "Last Month" },
  { id: "thisQuarter", label: "This Quarter" },
  { id: "lastQuarter", label: "Last Quarter" },
  { id: "thisYear", label: "Calendar Year" },
  { id: "lastYear", label: "Last Calendar Year" },
  { id: "thisFiscalYear", label: "This Fiscal Year" },
  { id: "lastFiscalYear", label: "Last Fiscal Year" },
  { id: "custom", label: "Custom Range" },
];

const COMPARISONS: { id: ExecutiveComparisonMode; label: string }[] = [
  { id: "none", label: "No Comparison" },
  { id: "thisYearVsLastYear", label: "This Year vs Last Year" },
  {
    id: "thisMonthVsSameMonthLastYear",
    label: "This Month vs Same Month Last Year",
  },
  { id: "customVsCustom", label: "Custom Range A vs B" },
];

export type ExecutiveFilterPanelProps = {
  draft: ExecutiveDashboardFilters;
  onChange: (next: ExecutiveDashboardFilters) => void;
  onApply: () => void;
  onClear: () => void;
  options?: ExecutiveFilterOptions | null;
  /** Hide footer actions when parent provides its own (e.g. mobile sheet). */
  showActions?: boolean;
};

export default function ExecutiveFilterPanel({
  draft,
  onChange,
  onApply,
  onClear,
  options,
  showActions = true,
}: ExecutiveFilterPanelProps) {
  const analyticsLabels = useAnalyticsLabels();
  const set = (patch: Partial<ExecutiveDashboardFilters>) =>
    onChange({ ...draft, ...patch });

  const comparing = (draft.comparisonMode ?? "none") !== "none";

  return (
    <div className="ax-filter-panel space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={comparing}
            onClick={() => set({ preset: p.id, comparisonMode: "none" })}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              !comparing && draft.preset === p.id
                ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40"
                : "bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-slate-200 disabled:opacity-40"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {!comparing && draft.preset === "custom" && (
        <div className="flex flex-wrap gap-3">
          <label className="text-xs text-slate-400">
            From
            <input
              type="date"
              value={draft.dateFrom || ""}
              onChange={(e) => set({ dateFrom: e.target.value })}
              className="ax-exec-input mt-1 block"
            />
          </label>
          <label className="text-xs text-slate-400">
            To
            <input
              type="date"
              value={draft.dateTo || ""}
              onChange={(e) => set({ dateTo: e.target.value })}
              className="ax-exec-input mt-1 block"
            />
          </label>
        </div>
      )}

      <div className="space-y-2 border-t border-slate-800 pt-3">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
          Comparison mode
        </p>
        <div className="flex flex-wrap gap-1.5">
          {COMPARISONS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => set({ comparisonMode: c.id })}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                (draft.comparisonMode ?? "none") === c.id
                  ? "bg-amber-500/20 text-amber-100 ring-1 ring-amber-400/40"
                  : "bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-slate-200"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        {draft.comparisonMode === "customVsCustom" && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <label className="text-xs text-slate-400">
              Range A from
              <input
                type="date"
                value={draft.compareFromA || ""}
                onChange={(e) => set({ compareFromA: e.target.value })}
                className="ax-exec-input mt-1 block w-full"
              />
            </label>
            <label className="text-xs text-slate-400">
              Range A to
              <input
                type="date"
                value={draft.compareToA || ""}
                onChange={(e) => set({ compareToA: e.target.value })}
                className="ax-exec-input mt-1 block w-full"
              />
            </label>
            <label className="text-xs text-slate-400">
              Range B from
              <input
                type="date"
                value={draft.compareFromB || ""}
                onChange={(e) => set({ compareFromB: e.target.value })}
                className="ax-exec-input mt-1 block w-full"
              />
            </label>
            <label className="text-xs text-slate-400">
              Range B to
              <input
                type="date"
                value={draft.compareToB || ""}
                onChange={(e) => set({ compareToB: e.target.value })}
                className="ax-exec-input mt-1 block w-full"
              />
            </label>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <Field
          label="Customer"
          value={draft.customers?.[0] || ""}
          options={options?.customers}
          onChange={(v) => set({ customers: v ? [v] : undefined })}
        />
        <Field
          label="Supplier"
          value={draft.suppliers?.[0] || ""}
          options={options?.suppliers}
          onChange={(v) => set({ suppliers: v ? [v] : undefined })}
        />
        <Field
          label="Product"
          value={draft.products?.[0] || ""}
          options={options?.products}
          onChange={(v) => set({ products: v ? [v] : undefined })}
        />
        <Field
          label="Collection"
          value={draft.collections?.[0] || ""}
          options={options?.collections}
          onChange={(v) => set({ collections: v ? [v] : undefined })}
        />
        <Field
          label="Customer Type"
          value={draft.customerTypes?.[0] || ""}
          options={options?.customerTypes}
          onChange={(v) => set({ customerTypes: v ? [v] : undefined })}
        />
        <Field
          label="Sales Channel"
          value={draft.salesChannels?.[0] || ""}
          options={options?.salesChannels}
          onChange={(v) => set({ salesChannels: v ? [v] : undefined })}
        />
        <Field
          label="Rayon"
          value={draft.productGroups?.[0] || ""}
          options={options?.rayons}
          onChange={(v) => set({ productGroups: v ? [v] : undefined })}
        />
        <Field
          label="Brand"
          value={draft.brands?.[0] || ""}
          options={options?.brands}
          onChange={(v) => set({ brands: v ? [v] : undefined })}
        />
      </div>

      <label className="block text-xs text-slate-400">
        Search
        <input
          value={draft.searchText || ""}
          onChange={(e) => set({ searchText: e.target.value || null })}
          placeholder="Invoice, customer, product…"
          className="ax-exec-input mt-1 w-full"
        />
      </label>

      {showActions && (
        <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-3">
          <button type="button" onClick={onApply} className="ax-exec-btn">
            {analyticsLabels.applyFilters}
          </button>
          <button type="button" onClick={onClear} className="ax-exec-btn-ghost">
            {analyticsLabels.clearFilters}
          </button>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options?: string[];
  onChange: (v: string) => void;
}) {
  const list = options ?? [];
  return (
    <label className="text-xs text-slate-400">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="ax-exec-input mt-1 block w-full min-h-10"
      >
        <option value="">Any</option>
        {list.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </label>
  );
}
