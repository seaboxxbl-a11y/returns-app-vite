/**
 * Customer Comparison — Phase 3 sales comparison workspace.
 */

import { useCallback, useEffect, useState } from "react";
import AnalyticsWorkspaceLayout, {
  AnalyticsSection,
} from "../components/AnalyticsWorkspaceLayout";
import CustomerComparisonBehaviourSection from "../components/customerComparison/CustomerComparisonBehaviourSection";
import CustomerComparisonCards from "../components/customerComparison/CustomerComparisonCards";
import CustomerComparisonCollectionTable from "../components/customerComparison/CustomerComparisonCollectionTable";
import CustomerComparisonOpportunities from "../components/customerComparison/CustomerComparisonOpportunities";
import CustomerComparisonProductTable from "../components/customerComparison/CustomerComparisonProductTable";
import CustomerComparisonRevenueChart from "../components/customerComparison/CustomerComparisonRevenueChart";
import CustomerComparisonSelector from "../components/customerComparison/CustomerComparisonSelector";
import CustomerComparisonTrendSummary from "../components/customerComparison/CustomerComparisonTrendSummary";
import "../components/customerComparison/customerComparison.css";
import "../components/customer/customerDetail.css";
import ExecutiveFilterBar from "../components/executive/ExecutiveFilterBar";
import ExecutiveLoading from "../components/executive/ExecutiveLoading";
import ExecutiveError from "../components/executive/ExecutiveError";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";
import { loadCustomerComparison } from "../services/customer/customerComparisonService";
import type { CustomerComparisonBundle } from "../services/customer/customerComparisonTypes";
import type { CustomerComparisonSelection } from "../services/customer/customerComparisonTypes";
import {
  buildExecutiveDemoFacts,
  extractFilterOptions,
  type ExecutiveDashboardFilters,
} from "../services/executiveDashboardService";
import { loadAnalyticsFacts } from "../services/query/queryExecutor";

const DEFAULT_FILTERS: ExecutiveDashboardFilters = {
  preset: "all",
  comparisonMode: "none",
};

const EMPTY_SELECTION: CustomerComparisonSelection = {
  customerA: "",
  mode: "customers",
  compareCustomers: [],
  segmentType: null,
};

export default function CustomerComparisonPage() {
  const analyticsLabels = useAnalyticsLabels();
  const pageLabels = analyticsLabels.pages.customerComparison;
  const sectionLabels = analyticsLabels.customerComparison.sections;

  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(DEFAULT_FILTERS);
  const [draftSelection, setDraftSelection] =
    useState<CustomerComparisonSelection>(EMPTY_SELECTION);
  const [appliedSelection, setAppliedSelection] =
    useState<CustomerComparisonSelection>(EMPTY_SELECTION);
  const [data, setData] = useState<CustomerComparisonBundle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bootstrapped, setBootstrapped] = useState(false);

  const loadOptions = useCallback(async () => {
    try {
      const live = await loadAnalyticsFacts({});
      const usingDemoData = live.length === 0;
      const facts = usingDemoData ? buildExecutiveDemoFacts() : live;
      const filterOptions = extractFilterOptions(facts);
      const customerTypes = filterOptions.customerTypes.filter(Boolean);
      setData((prev) =>
        prev
          ? { ...prev, filterOptions, customerTypes, usingDemoData }
          : ({
              cards: [],
              revenueChart: [],
              chartSeries: [],
              products: [],
              collections: [],
              behaviour: [],
              opportunities: [],
              insights: [],
              filterOptions,
              usingDemoData,
              customerTypes,
            } satisfies CustomerComparisonBundle)
      );
      setDraftSelection((prev) => {
        if (prev.customerA) return prev;
        const first = filterOptions.customers[0];
        const second = filterOptions.customers[1];
        if (!first) return prev;
        return {
          customerA: first,
          mode: "customers",
          compareCustomers: second ? [second] : [],
          segmentType: null,
        };
      });
    } catch {
      /* options load is best-effort */
    } finally {
      setBootstrapped(true);
    }
  }, []);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  const runComparison = useCallback(
    async (selection: CustomerComparisonSelection, filters: ExecutiveDashboardFilters) => {
      if (!selection.customerA) return;
      if (
        selection.mode === "customers" &&
        selection.compareCustomers.length === 0
      ) {
        return;
      }
      if (selection.mode === "segment" && !selection.segmentType) return;

      setLoading(true);
      setError(null);
      try {
        setData(await loadCustomerComparison(selection, filters));
        setAppliedSelection(selection);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const customers = data?.filterOptions.customers ?? [];

  const toolbar = (
    <>
      <ExecutiveFilterBar
        draft={draftFilters}
        applied={appliedFilters}
        onChange={setDraftFilters}
        onApply={(next) => setAppliedFilters(next ?? { ...draftFilters })}
        onClear={() => {
          setDraftFilters(DEFAULT_FILTERS);
          setAppliedFilters(DEFAULT_FILTERS);
        }}
        options={data?.filterOptions}
      />
    </>
  );

  const hasResult =
    data &&
    data.cards.length > 1 &&
    appliedSelection.customerA &&
    !loading;

  return (
    <AnalyticsWorkspaceLayout
      title={pageLabels.title}
      subtitle={pageLabels.subtitle}
      toolbar={toolbar}
    >
      {!bootstrapped && <ExecutiveLoading />}

      {error && (
        <ExecutiveError
          message={error}
          onRetry={() => void runComparison(appliedSelection, appliedFilters)}
        />
      )}

      <div className="ax-cmp2-layout">
        <CustomerComparisonSelector
          selection={draftSelection}
          customers={customers}
          customerTypes={data?.customerTypes ?? []}
          onChange={setDraftSelection}
          onCompare={() => void runComparison(draftSelection, appliedFilters)}
          loading={loading}
        />

        <div className="space-y-4 min-w-0">
          {loading && <ExecutiveLoading />}

          {!loading && !hasResult && bootstrapped && (
            <p className="rounded-lg border border-slate-700/60 bg-slate-900/50 px-4 py-6 text-sm text-slate-400">
              {analyticsLabels.customerComparison.cards.empty}
            </p>
          )}

          {hasResult && data && (
            <div className="ax-cmp2-main">
              <AnalyticsSection
                title={sectionLabels.cards}
                className="ax-cmp2-span-2"
              >
                <CustomerComparisonCards cards={data.cards} />
              </AnalyticsSection>

              <AnalyticsSection
                title={sectionLabels.chart}
                className="ax-cmp2-span-2"
              >
                <CustomerComparisonRevenueChart
                  revenueChart={data.revenueChart}
                  chartSeries={data.chartSeries}
                />
              </AnalyticsSection>

              <AnalyticsSection title={sectionLabels.products}>
                <CustomerComparisonProductTable
                  rows={data.products}
                  series={data.chartSeries}
                />
              </AnalyticsSection>

              <AnalyticsSection title={sectionLabels.collections}>
                <CustomerComparisonCollectionTable
                  rows={data.collections}
                  series={data.chartSeries}
                />
              </AnalyticsSection>

              <AnalyticsSection
                title={sectionLabels.behaviour}
                className="ax-cmp2-span-2"
              >
                <CustomerComparisonBehaviourSection rows={data.behaviour} />
              </AnalyticsSection>

              <AnalyticsSection title={sectionLabels.opportunities}>
                <CustomerComparisonOpportunities
                  rows={data.opportunities}
                  customerA={appliedSelection.customerA}
                />
              </AnalyticsSection>

              <AnalyticsSection title={sectionLabels.insights}>
                <CustomerComparisonTrendSummary insights={data.insights} />
              </AnalyticsSection>
            </div>
          )}

          {data?.usingDemoData && hasResult && (
            <p className="text-xs text-amber-200/90">
              Demo data — import sales facts for live comparisons.
            </p>
          )}
        </div>
      </div>
    </AnalyticsWorkspaceLayout>
  );
}
