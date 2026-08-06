/**
 * Customer Intelligence — Phase 2 drill-through page.
 * All metrics derived from existing Analytics facts (no Firestore changes).
 */

import { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AnalyticsWorkspaceLayout, {
  AnalyticsSection,
} from "../components/AnalyticsWorkspaceLayout";
import CustomerActivitySection from "../components/customer/CustomerActivitySection";
import CustomerCollectionSection from "../components/customer/CustomerCollectionSection";
import CustomerInsightsSection from "../components/customer/CustomerInsightsSection";
import CustomerLostProductsSection from "../components/customer/CustomerLostProductsSection";
import CustomerOverviewSection from "../components/customer/CustomerOverviewSection";
import CustomerProductSection from "../components/customer/CustomerProductSection";
import CustomerPurchaseTrendSection from "../components/customer/CustomerPurchaseTrendSection";
import CustomerYearComparisonSection from "../components/customer/CustomerYearComparisonSection";
import "../components/customer/customerDetail.css";
import ExecutiveFilterBar from "../components/executive/ExecutiveFilterBar";
import ExecutiveLoading from "../components/executive/ExecutiveLoading";
import ExecutiveError from "../components/executive/ExecutiveError";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";
import {
  loadCustomerIntelligence,
} from "../services/customer/customerIntelligenceService";
import type { CustomerIntelligenceBundle } from "../services/customer/customerIntelligenceTypes";
import type { ExecutiveDashboardFilters } from "../services/executiveDashboardService";

const DEFAULT: ExecutiveDashboardFilters = {
  preset: "all",
  comparisonMode: "none",
};

export default function CustomerDetailPage() {
  const analyticsLabels = useAnalyticsLabels();
  const { customerId = "" } = useParams();
  const [params] = useSearchParams();
  const name = params.get("name") || decodeURIComponent(customerId);
  const pageLabels = analyticsLabels.pages.customerDetail;
  const sectionLabels = analyticsLabels.customerDetail.sections;

  const [draft, setDraft] = useState(DEFAULT);
  const [applied, setApplied] = useState(DEFAULT);
  const [data, setData] = useState<CustomerIntelligenceBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(
    async (filters: ExecutiveDashboardFilters) => {
      if (!name) return;
      setLoading(true);
      setError(null);
      try {
        setData(await loadCustomerIntelligence(name, filters));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setData(null);
      } finally {
        setLoading(false);
      }
    },
    [name]
  );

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
      title={(data?.overview.customerName ?? name) || "Customer"}
      subtitle={pageLabels.title}
      meta={
        <Link
          to="/analytics/customers"
          className="text-xs text-cyan-300 hover:underline"
        >
          ← {pageLabels.backToCustomers}
        </Link>
      }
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
              Demo data — import sales facts in Import Centre for live customer
              intelligence.
            </p>
          )}

          <AnalyticsSection title={sectionLabels.overview}>
            <CustomerOverviewSection overview={data.overview} />
          </AnalyticsSection>

          <AnalyticsSection title={sectionLabels.purchaseTrend}>
            <CustomerPurchaseTrendSection
              monthly={data.purchaseTrend.monthly}
              weekly={data.purchaseTrend.weekly}
              yearly={data.purchaseTrend.yearly}
            />
          </AnalyticsSection>

          <AnalyticsSection title={sectionLabels.yearComparison}>
            <CustomerYearComparisonSection series={data.yearComparison} />
          </AnalyticsSection>

          <AnalyticsSection title={sectionLabels.products}>
            <CustomerProductSection rows={data.topProducts} />
          </AnalyticsSection>

          <AnalyticsSection title={sectionLabels.collections}>
            <CustomerCollectionSection rows={data.collections} />
          </AnalyticsSection>

          <AnalyticsSection title={sectionLabels.lostProducts}>
            <CustomerLostProductsSection rows={data.lostProducts} />
          </AnalyticsSection>

          <AnalyticsSection title={sectionLabels.activity}>
            <CustomerActivitySection rows={data.activity} />
          </AnalyticsSection>

          <AnalyticsSection title={sectionLabels.insights}>
            <CustomerInsightsSection insights={data.insights} />
          </AnalyticsSection>
        </div>
      )}
    </AnalyticsWorkspaceLayout>
  );
}
