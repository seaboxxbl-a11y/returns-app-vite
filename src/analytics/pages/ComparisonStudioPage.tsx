/**
 * Seaboxx Analytics — Universal Comparison Studio (Sprint A7).
 * Builds comparison requests only; all data via runAnalyticsQuery().
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import ComparisonBuilder from "../components/comparison/ComparisonBuilder";
import ComparisonChart from "../components/comparison/ComparisonChart";
import ComparisonPreview from "../components/comparison/ComparisonPreview";
import ComparisonSummary from "../components/comparison/ComparisonSummary";
import ComparisonTable from "../components/comparison/ComparisonTable";
import ComparisonToolbar from "../components/comparison/ComparisonToolbar";
import EmptyComparisonState from "../components/comparison/EmptyComparisonState";
import FavouriteComparisonList from "../components/comparison/FavouriteComparisonList";
import SavedComparisonDialog from "../components/comparison/SavedComparisonDialog";
import "../components/comparison/comparison.css";
import "../components/executive/executive.css";
import { useComparisonStudio } from "../hooks/useComparisonStudio";
import { useSavedComparisons } from "../hooks/useSavedComparisons";
import type { ComparisonRequest } from "../models/comparison/ComparisonRequest";

export default function ComparisonStudioPage() {
  const nav = useNavigate();
  const studio = useComparisonStudio();
  const saved = useSavedComparisons();
  const [saveOpen, setSaveOpen] = useState(false);

  const loadRequest = (request: ComparisonRequest) => {
    studio.replaceDraft(request);
    void studio.run(request);
    saved.refresh();
  };

  return (
    <div className="ax-exec">
      <div className="ax-exec-inner">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
              Seaboxx Analytics
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-50">
              Comparison Studio
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Universal comparisons — periods, entities, multi-dimensions. Engine does the math.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="ax-exec-btn-ghost"
              onClick={() => nav("/analytics/executive")}
            >
              Executive
            </button>
            <button
              type="button"
              className="ax-exec-btn-ghost"
              onClick={() => nav("/analytics/import-centre")}
            >
              Import Centre
            </button>
            <ComparisonToolbar
              loading={studio.loading}
              usingDemoData={studio.result?.usingDemoData}
              onRun={() => void studio.run()}
              onSave={() => setSaveOpen(true)}
              onReset={studio.resetDraft}
            />
          </div>
        </header>

        {studio.error ? (
          <div className="ax-exec-card border border-rose-500/30 bg-rose-950/30 text-sm text-rose-200">
            {studio.error}
            {studio.issues.length > 1 ? (
              <ul className="mt-2 list-disc pl-5 text-xs text-rose-300/90">
                {studio.issues.map((i) => (
                  <li key={`${i.field}-${i.message}`}>{i.message}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="ax-cmp-layout">
          <aside className="space-y-4">
            <FavouriteComparisonList
              favourites={saved.favourites}
              presets={saved.presets}
              onLoad={loadRequest}
              onDeleteFavourite={saved.removeFavourite}
              onTogglePin={saved.togglePin}
            />
          </aside>

          <div className="space-y-4">
            <ComparisonBuilder
              request={studio.draft}
              onChange={studio.setDraft}
            />
            <ComparisonPreview request={studio.draft} />

            {studio.loading && !studio.result ? (
              <div className="ax-exec-card text-sm text-slate-400">Running comparison…</div>
            ) : null}

            {!studio.loading && !studio.result && !studio.error ? (
              <EmptyComparisonState
                onLoadPreset={() => {
                  const first = saved.presets[0];
                  if (first) loadRequest(first.request);
                }}
              />
            ) : null}

            {studio.result ? (
              <>
                <ComparisonSummary data={studio.result} />
                <div className="grid gap-4 xl:grid-cols-2">
                  <ComparisonChart data={studio.result} />
                  <div className="ax-exec-card space-y-2 text-sm text-slate-300">
                    <h3 className="font-semibold text-slate-100">Run meta</h3>
                    <p>
                      Duration{" "}
                      <span className="tabular-nums text-cyan-300">
                        {studio.result.result.meta.durationMs}ms
                      </span>
                      {studio.result.result.meta.cacheHit ? " · cache hit" : ""}
                    </p>
                    <p>
                      Rows filtered{" "}
                      <span className="tabular-nums">
                        {studio.result.result.summary.filteredRowCount}
                      </span>{" "}
                      · groups{" "}
                      <span className="tabular-nums">
                        {studio.result.result.summary.groupCount}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Credit notes applied:{" "}
                      {studio.result.result.meta.creditNotesApplied ? "yes" : "no"}
                    </p>
                  </div>
                </div>
                <ComparisonTable data={studio.result} />
              </>
            ) : null}
          </div>
        </div>
      </div>

      <SavedComparisonDialog
        open={saveOpen}
        defaultName={studio.draft.name || "Untitled comparison"}
        onClose={() => setSaveOpen(false)}
        onSave={(name) => {
          saved.saveFavourite(name, { ...studio.draft, name });
          studio.updateDraft({ name });
        }}
      />
    </div>
  );
}
