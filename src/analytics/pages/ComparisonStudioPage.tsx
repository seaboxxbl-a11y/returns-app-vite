/**
 * Seaboxx Analytics — Universal Comparison Studio (Sprint A7).
 * Guided wizard UI; all data via runAnalyticsQuery().
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import AnalyticsHowToUse from "../components/AnalyticsHowToUse";
import AnalyticsWorkspaceLayout, {
  AnalyticsSection,
} from "../components/AnalyticsWorkspaceLayout";
import ComparisonBuilder from "../components/comparison/ComparisonBuilder";
import ComparisonChart from "../components/comparison/ComparisonChart";
import ComparisonSummary from "../components/comparison/ComparisonSummary";
import ComparisonTable from "../components/comparison/ComparisonTable";
import ComparisonToolbar from "../components/comparison/ComparisonToolbar";
import EmptyComparisonState from "../components/comparison/EmptyComparisonState";
import FavouriteComparisonList from "../components/comparison/FavouriteComparisonList";
import SavedComparisonDialog from "../components/comparison/SavedComparisonDialog";
import "../components/comparison/comparison.css";
import { useComparisonStudio } from "../hooks/useComparisonStudio";
import { useSavedComparisons } from "../hooks/useSavedComparisons";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";
import type { ComparisonRequest } from "../models/comparison/ComparisonRequest";

export default function ComparisonStudioPage() {
  const analyticsLabels = useAnalyticsLabels();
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
    <AnalyticsWorkspaceLayout
      title={analyticsLabels.pages.comparison.title}
      subtitle={analyticsLabels.pages.comparison.subtitle}
      toolbar={
        <>
          <AnalyticsHowToUse surface="comparison" />
          <button
            type="button"
            className="ax-exec-btn-ghost"
            onClick={() => nav("/analytics/executive")}
          >
            Executive
          </button>
          <ComparisonToolbar
            loading={studio.loading}
            usingDemoData={studio.result?.usingDemoData}
            onRun={() => void studio.run()}
            onSave={() => setSaveOpen(true)}
            onReset={studio.resetDraft}
          />
        </>
      }
    >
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
            onRun={() => void studio.run()}
            running={studio.loading}
          />

          {studio.loading ? (
            <div className="ax-exec-card flex items-center gap-3 text-sm text-slate-300">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-300" />
              Calculating KPIs… Preparing Charts…
            </div>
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
              <AnalyticsSection title={analyticsLabels.sections.kpis}>
                <ComparisonSummary data={studio.result} />
              </AnalyticsSection>
              <AnalyticsSection title={analyticsLabels.sections.charts}>
                <ComparisonChart data={studio.result} />
              </AnalyticsSection>
              <AnalyticsSection title={analyticsLabels.sections.tables}>
                <ComparisonTable data={studio.result} />
              </AnalyticsSection>
            </>
          ) : null}
        </div>
      </div>

      <SavedComparisonDialog
        open={saveOpen}
        defaultName={studio.draft.name || "My comparison"}
        onClose={() => setSaveOpen(false)}
        onSave={(name) => {
          saved.saveFavourite(name, { ...studio.draft, name });
          setSaveOpen(false);
        }}
      />
    </AnalyticsWorkspaceLayout>
  );
}
