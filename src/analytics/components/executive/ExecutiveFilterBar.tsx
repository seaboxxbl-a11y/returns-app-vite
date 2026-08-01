/**
 * Executive sticky filter bar (Sprint A6).
 */

import type {
  ExecutiveDashboardFilters,
  ExecutiveDatePreset,
} from "../../services/executiveDashboardService";

const PRESETS: { id: ExecutiveDatePreset; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "thisWeek", label: "This Week" },
  { id: "lastWeek", label: "Last Week" },
  { id: "thisMonth", label: "This Month" },
  { id: "lastMonth", label: "Last Month" },
  { id: "thisQuarter", label: "This Quarter" },
  { id: "lastQuarter", label: "Last Quarter" },
  { id: "thisFiscalYear", label: "This Fiscal Year" },
  { id: "lastFiscalYear", label: "Last Fiscal Year" },
  { id: "custom", label: "Custom Range" },
];

type Props = {
  draft: ExecutiveDashboardFilters;
  onChange: (next: ExecutiveDashboardFilters) => void;
  onApply: () => void;
  onClear: () => void;
};

export default function ExecutiveFilterBar({
  draft,
  onChange,
  onApply,
  onClear,
}: Props) {
  const set = (patch: Partial<ExecutiveDashboardFilters>) =>
    onChange({ ...draft, ...patch });

  return (
    <div className="ax-exec-sticky ax-exec-card space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => set({ preset: p.id })}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              draft.preset === p.id
                ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40"
                : "bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-slate-200"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {draft.preset === "custom" && (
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

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        <Field
          label="Customer"
          value={draft.customers?.[0] || ""}
          onChange={(v) => set({ customers: v ? [v] : undefined })}
        />
        <Field
          label="Supplier"
          value={draft.suppliers?.[0] || ""}
          onChange={(v) => set({ suppliers: v ? [v] : undefined })}
        />
        <Field
          label="Salesperson"
          value={draft.salespersons?.[0] || ""}
          onChange={(v) => set({ salespersons: v ? [v] : undefined })}
        />
        <Field
          label="Product"
          value={draft.products?.[0] || ""}
          onChange={(v) => set({ products: v ? [v] : undefined })}
        />
        <Field
          label="Collection"
          value={draft.collections?.[0] || ""}
          onChange={(v) => set({ collections: v ? [v] : undefined })}
        />
        <Field
          label="Customer Type"
          value={draft.customerTypes?.[0] || ""}
          onChange={(v) => set({ customerTypes: v ? [v] : undefined })}
        />
        <Field
          label="Brand"
          value={draft.brands?.[0] || ""}
          onChange={(v) => set({ brands: v ? [v] : undefined })}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onApply} className="ax-exec-btn">
          Apply Filters
        </button>
        <button type="button" onClick={onClear} className="ax-exec-btn-ghost">
          Clear Filters
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="text-xs text-slate-400">
      {label}
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Any"
        className="ax-exec-input mt-1 w-full"
      />
    </label>
  );
}
