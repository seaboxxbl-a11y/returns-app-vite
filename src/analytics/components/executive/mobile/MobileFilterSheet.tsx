/**
 * Mobile filter trigger + full-screen bottom sheet (Executive Mobile V2).
 * Applies same draft/apply/clear contracts as desktop — UI only.
 */

import { useEffect } from "react";
import type {
  ExecutiveDashboardFilters,
  ExecutiveDatePreset,
  ExecutiveComparisonMode,
  ExecutiveFilterOptions,
} from "../../../services/executiveDashboardService";
import MobileSearchableSelect from "./MobileSearchableSelect";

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

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: ExecutiveDashboardFilters;
  onChange: (next: ExecutiveDashboardFilters) => void;
  onApply: () => void;
  onClear: () => void;
  options?: ExecutiveFilterOptions | null;
};

export default function MobileFilterSheet({
  open,
  onOpenChange,
  draft,
  onChange,
  onApply,
  onClear,
  options,
}: Props) {
  const set = (patch: Partial<ExecutiveDashboardFilters>) =>
    onChange({ ...draft, ...patch });

  const comparing = (draft.comparisonMode ?? "none") !== "none";

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const handleApply = () => {
    onApply();
    onOpenChange(false);
  };

  return (
    <>
      <div className="ax-exec-m-filter-bar">
        <p className="ax-exec-m-filter-bar-title">Filters</p>
        <button
          type="button"
          className="ax-exec-m-touch-btn"
          aria-expanded={open}
          onClick={() => onOpenChange(true)}
        >
          Show Filters
        </button>
      </div>

      {open && (
        <div
          className="ax-exec-m-sheet-root"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard filters"
        >
          <button
            type="button"
            className="ax-exec-m-sheet-backdrop"
            aria-label="Close filters"
            onClick={() => onOpenChange(false)}
          />
          <div className="ax-exec-m-sheet">
            <header className="ax-exec-m-sheet-header">
              <div className="ax-exec-m-sheet-handle" aria-hidden />
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-50">
                  Filters
                </h2>
                <button
                  type="button"
                  className="ax-exec-m-touch-btn-ghost"
                  onClick={() => onOpenChange(false)}
                >
                  Hide Filters
                </button>
              </div>
            </header>

            <div className="ax-exec-m-sheet-body">
              <p className="ax-exec-m-section-label">Period</p>
              <div className="ax-exec-m-hscroll" role="list">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="listitem"
                    disabled={comparing}
                    onClick={() =>
                      set({ preset: p.id, comparisonMode: "none" })
                    }
                    className={`ax-exec-m-chip ${
                      !comparing && draft.preset === p.id ? "is-active" : ""
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {!comparing && draft.preset === "custom" && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="text-xs text-slate-400">
                    From
                    <input
                      type="date"
                      value={draft.dateFrom || ""}
                      onChange={(e) => set({ dateFrom: e.target.value })}
                      className="ax-exec-input mt-1 block w-full min-h-12"
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    To
                    <input
                      type="date"
                      value={draft.dateTo || ""}
                      onChange={(e) => set({ dateTo: e.target.value })}
                      className="ax-exec-input mt-1 block w-full min-h-12"
                    />
                  </label>
                </div>
              )}

              <p className="ax-exec-m-section-label mt-5">Comparison mode</p>
              <div className="ax-exec-m-hscroll" role="list">
                {COMPARISONS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="listitem"
                    onClick={() => set({ comparisonMode: c.id })}
                    className={`ax-exec-m-chip ax-exec-m-chip-amber ${
                      (draft.comparisonMode ?? "none") === c.id
                        ? "is-active"
                        : ""
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {draft.comparisonMode === "customVsCustom" && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {(
                    [
                      ["compareFromA", "Range A from"],
                      ["compareToA", "Range A to"],
                      ["compareFromB", "Range B from"],
                      ["compareToB", "Range B to"],
                    ] as const
                  ).map(([key, lab]) => (
                    <label key={key} className="text-xs text-slate-400">
                      {lab}
                      <input
                        type="date"
                        value={(draft[key] as string) || ""}
                        onChange={(e) => set({ [key]: e.target.value })}
                        className="ax-exec-input mt-1 block w-full min-h-12"
                      />
                    </label>
                  ))}
                </div>
              )}

              <p className="ax-exec-m-section-label mt-5">Dimensions</p>
              <div className="space-y-3">
                <MobileSearchableSelect
                  label="Customer"
                  value={draft.customers?.[0] || ""}
                  options={options?.customers}
                  onChange={(v) => set({ customers: v ? [v] : undefined })}
                />
                <MobileSearchableSelect
                  label="Supplier"
                  value={draft.suppliers?.[0] || ""}
                  options={options?.suppliers}
                  onChange={(v) => set({ suppliers: v ? [v] : undefined })}
                />
                <MobileSearchableSelect
                  label="Product"
                  value={draft.products?.[0] || ""}
                  options={options?.products}
                  onChange={(v) => set({ products: v ? [v] : undefined })}
                />
                <MobileSearchableSelect
                  label="Collection"
                  value={draft.collections?.[0] || ""}
                  options={options?.collections}
                  onChange={(v) => set({ collections: v ? [v] : undefined })}
                />
                <MobileSearchableSelect
                  label="Customer Type"
                  value={draft.customerTypes?.[0] || ""}
                  options={options?.customerTypes}
                  onChange={(v) => set({ customerTypes: v ? [v] : undefined })}
                />
                <MobileSearchableSelect
                  label="Sales Channel"
                  value={draft.salesChannels?.[0] || ""}
                  options={options?.salesChannels}
                  onChange={(v) => set({ salesChannels: v ? [v] : undefined })}
                />
                <MobileSearchableSelect
                  label="Rayon"
                  value={draft.productGroups?.[0] || ""}
                  options={options?.rayons}
                  onChange={(v) => set({ productGroups: v ? [v] : undefined })}
                />
                <MobileSearchableSelect
                  label="Brand"
                  value={draft.brands?.[0] || ""}
                  options={options?.brands}
                  onChange={(v) => set({ brands: v ? [v] : undefined })}
                />
              </div>

              <label className="mt-5 block text-xs text-slate-400">
                Search
                <input
                  value={draft.searchText || ""}
                  onChange={(e) =>
                    set({ searchText: e.target.value || null })
                  }
                  placeholder="Invoice, customer, product…"
                  className="ax-exec-input mt-1 w-full min-h-12"
                />
              </label>
            </div>

            <footer className="ax-exec-m-sheet-footer">
              <button
                type="button"
                onClick={onClear}
                className="ax-exec-m-touch-btn-ghost flex-1"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="ax-exec-btn ax-exec-m-apply flex-1"
              >
                Apply Filters
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
