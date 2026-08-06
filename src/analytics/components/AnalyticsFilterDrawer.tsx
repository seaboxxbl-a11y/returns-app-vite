/**
 * Compact filter trigger + slide-over (desktop) or bottom sheet (mobile).
 * Wraps ExecutiveFilterPanel — filter logic unchanged.
 */

import { useEffect, useState } from "react";
import type {
  ExecutiveDashboardFilters,
  ExecutiveFilterOptions,
} from "../services/executiveDashboardService";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";
import { useIsMobile } from "../hooks/useIsMobile";
import ExecutiveFilterPanel from "./executive/ExecutiveFilterPanel";
import {
  listFavoriteFilters,
  removeFavoriteFilter,
  saveFavoriteFilter,
  type FavoriteFilter,
} from "../utils/analyticsFavoriteFilters";

type Props = {
  draft: ExecutiveDashboardFilters;
  onChange: (next: ExecutiveDashboardFilters) => void;
  onApply: (filters?: ExecutiveDashboardFilters) => void;
  onClear: () => void;
  options?: ExecutiveFilterOptions | null;
};

function countActiveFilters(draft: ExecutiveDashboardFilters): number {
  let n = 0;
  if (draft.preset && draft.preset !== "all") n++;
  if ((draft.comparisonMode ?? "none") !== "none") n++;
  if (draft.customers?.length) n++;
  if (draft.suppliers?.length) n++;
  if (draft.products?.length) n++;
  if (draft.collections?.length) n++;
  if (draft.customerTypes?.length) n++;
  if (draft.salesChannels?.length) n++;
  if (draft.productGroups?.length) n++;
  if (draft.brands?.length) n++;
  if (draft.searchText) n++;
  return n;
}

export default function AnalyticsFilterDrawer({
  draft,
  onChange,
  onApply,
  onClear,
  options,
}: Props) {
  const analyticsLabels = useAnalyticsLabels();
  const [open, setOpen] = useState(false);
  const [favorites, setFavorites] = useState<FavoriteFilter[]>(() =>
    listFavoriteFilters()
  );
  const [saveName, setSaveName] = useState("");
  const isMobile = useIsMobile();
  const activeCount = countActiveFilters(draft);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const handleApply = () => {
    onApply(draft);
    setOpen(false);
  };

  const handleClear = () => {
    onClear();
  };

  const handleSaveFavorite = () => {
    saveFavoriteFilter(saveName || "Favourite", draft);
    setFavorites(listFavoriteFilters());
    setSaveName("");
  };

  const applyFavorite = (f: FavoriteFilter) => {
    onChange(f.filters);
    onApply(f.filters);
    setOpen(false);
  };

  return (
    <>
      {isMobile ? (
        <button
          type="button"
          className="ax-filter-fab"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          {analyticsLabels.filters}
          {activeCount > 0 ? (
            <span className="ax-filter-badge">{activeCount}</span>
          ) : null}
        </button>
      ) : (
        <button
          type="button"
          className="ax-exec-btn-ghost ax-filter-trigger"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          {analyticsLabels.filters}
          {activeCount > 0 ? (
            <span className="ax-filter-badge ax-filter-badge--inline">
              {activeCount}
            </span>
          ) : null}
        </button>
      )}

      {open && (
        <div
          className="ax-filter-drawer-root"
          role="dialog"
          aria-modal="true"
          aria-label={analyticsLabels.filtersTitle}
        >
          <button
            type="button"
            className="ax-filter-drawer-backdrop"
            aria-label={analyticsLabels.close}
            onClick={() => setOpen(false)}
          />
          <div
            className={`ax-filter-drawer-panel${
              isMobile ? " ax-filter-drawer-panel--sheet" : ""
            }`}
          >
            <header className="ax-filter-drawer-header">
              <h2 className="text-base font-semibold text-slate-100">
                {analyticsLabels.filtersTitle}
              </h2>
              <button
                type="button"
                className="ax-exec-btn-ghost min-h-10 px-3"
                onClick={() => setOpen(false)}
              >
                {analyticsLabels.close}
              </button>
            </header>
            <div className="ax-filter-drawer-body">
              {favorites.length > 0 && (
                <div className="ax-fav-filters">
                  <p className="ax-fav-filters-title">Saved favourites</p>
                  {favorites.map((f) => (
                    <div key={f.id} className="ax-fav-filter-row">
                      <button
                        type="button"
                        className="ax-fav-filter-btn"
                        onClick={() => applyFavorite(f)}
                      >
                        {f.name}
                      </button>
                      <button
                        type="button"
                        className="ax-exec-btn-ghost px-2 text-xs"
                        aria-label={`Remove ${f.name}`}
                        onClick={() => {
                          removeFavoriteFilter(f.id);
                          setFavorites(listFavoriteFilters());
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="mb-4 flex gap-2">
                <input
                  className="ax-exec-input flex-1 text-xs"
                  placeholder="Name this filter set…"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                />
                <button
                  type="button"
                  className="ax-exec-btn-ghost shrink-0 text-xs"
                  onClick={handleSaveFavorite}
                >
                  Save
                </button>
              </div>
              <ExecutiveFilterPanel
                draft={draft}
                onChange={onChange}
                onApply={handleApply}
                onClear={handleClear}
                options={options}
                showActions={false}
              />
            </div>
            <footer className="ax-filter-drawer-footer">
              <button
                type="button"
                className="ax-exec-btn-ghost min-h-11 flex-1"
                onClick={handleClear}
              >
                {analyticsLabels.clearFilters}
              </button>
              <button
                type="button"
                className="ax-exec-btn min-h-11 flex-1"
                onClick={handleApply}
              >
                {analyticsLabels.applyFilters}
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}
