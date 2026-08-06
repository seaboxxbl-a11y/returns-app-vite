/**
 * Executive Sales Intelligence — "What needs my attention today?"
 */

import { useCallback, useEffect, useState } from "react";
import AnalyticsWorkspaceLayout, {
  AnalyticsSection,
} from "../components/AnalyticsWorkspaceLayout";
import ExecutiveCollectionCards from "../components/executiveSales/ExecutiveCollectionCards";
import ExecutiveDeclinesList from "../components/executiveSales/ExecutiveDeclinesList";
import ExecutiveGrowersList from "../components/executiveSales/ExecutiveGrowersList";
import ExecutiveHeatmap from "../components/executiveSales/ExecutiveHeatmap";
import ExecutiveOpportunitiesList from "../components/executiveSales/ExecutiveOpportunitiesList";
import ExecutiveProductMovement from "../components/executiveSales/ExecutiveProductMovement";
import ExecutiveScoreboard from "../components/executiveSales/ExecutiveScoreboard";
import ExecutiveTimeline from "../components/executiveSales/ExecutiveTimeline";
import ExecutiveVisitList from "../components/executiveSales/ExecutiveVisitList";
import "../components/executiveSales/executiveSales.css";
import ExecutiveFilterBar from "../components/executive/ExecutiveFilterBar";
import ExecutiveLoading from "../components/executive/ExecutiveLoading";
import ExecutiveError from "../components/executive/ExecutiveError";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";
import { loadExecutiveSalesIntelligence } from "../services/executive/executiveSalesIntelligenceService";
import type { ExecutiveSalesIntelligenceBundle } from "../services/executive/executiveSalesIntelligenceTypes";
import type { ExecutiveDashboardFilters } from "../services/executiveDashboardService";

const DEFAULT: ExecutiveDashboardFilters = {
  preset: "all",
  comparisonMode: "none",
};

export default function ExecutiveSalesIntelligencePage() {
  const analyticsLabels = useAnalyticsLabels();
  const pageLabels = analyticsLabels.pages.executiveSales;
  const sections = analyticsLabels.executiveSales.sections;

  const [draft, setDraft] = useState(DEFAULT);
  const [applied, setApplied] = useState(DEFAULT);
  const [data, setData] = useState<ExecutiveSalesIntelligenceBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (filters: ExecutiveDashboardFilters) => {
    setLoading(true);
    setError(null);
    try {
      setData(await loadExecutiveSalesIntelligence(filters));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(applied);
  }, [applied, reload]);

  const toolbar = (
    <>
      <ExecutiveFilterBar
        draft={draft}
        applied={applied}
        onChange={setDraft}
        onApply={(next) => setApplied(next ?? { ...draft })}
        onClear={() => {
          setDraft(DEFAULT);
          setApplied(DEFAULT);
        }}
        options={data?.filterOptions}
      />
      <button
        type="button"
        className="ax-exec-btn-ghost"
        onClick={() => void reload(applied)}
      >
        Refresh
      </button>
    </>
  );

  return (
    <AnalyticsWorkspaceLayout
      title={pageLabels.title}
      subtitle={pageLabels.subtitle}
      toolbar={toolbar}
    >
      {loading && <ExecutiveLoading />}
      {!loading && error && (
        <ExecutiveError message={error} onRetry={() => void reload(applied)} />
      )}
      {!loading && !error && data && (
        <div className="ax-exec-fade space-y-4">
          {data.usingDemoData && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-xs text-amber-100">
              Demo data — import sales facts for live executive intelligence.
            </p>
          )}

          <AnalyticsSection title={sections.scoreboard}>
            <ExecutiveScoreboard kpis={data.scoreboard} filters={applied} />
          </AnalyticsSection>

          <div className="ax-esi-grid">
            <AnalyticsSection title={sections.growers} viewTag="sales-detail">
              <ExecutiveGrowersList rows={data.growers} filters={applied} />
            </AnalyticsSection>

            <AnalyticsSection title={sections.declines} viewTag="sales-detail">
              <ExecutiveDeclinesList rows={data.declines} filters={applied} />
            </AnalyticsSection>

            <AnalyticsSection title={sections.productMovement} className="ax-esi-span-2">
              <ExecutiveProductMovement cards={data.productMovement} />
            </AnalyticsSection>

            <AnalyticsSection title={sections.collections} className="ax-esi-span-2">
              <ExecutiveCollectionCards cards={data.collections} />
            </AnalyticsSection>

            <AnalyticsSection title={sections.visits}>
              <ExecutiveVisitList rows={data.visits} />
            </AnalyticsSection>

            <AnalyticsSection title={sections.opportunities}>
              <ExecutiveOpportunitiesList rows={data.opportunities} />
            </AnalyticsSection>

            <AnalyticsSection title={sections.timeline} className="ax-esi-span-2">
              <ExecutiveTimeline events={data.timeline} />
            </AnalyticsSection>

            <AnalyticsSection title={sections.heatmap} className="ax-esi-span-3">
              <ExecutiveHeatmap heatmap={data.heatmap} />
            </AnalyticsSection>
          </div>
        </div>
      )}
    </AnalyticsWorkspaceLayout>
  );
}
