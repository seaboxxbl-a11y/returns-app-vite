/**
 * Executive Dashboard Mobile V2 — presentation shell only.
 * Consumes the same dashboard bundle as desktop; no query/KPI changes.
 */

import { useEffect, useRef, useState } from "react";
import type {
  ExecutiveDashboardBundle,
  ExecutiveDashboardFilters,
  ExecutiveFilterOptions,
} from "../../../services/executiveDashboardService";
import type { ChartExportContext } from "../AnalyticsChartPanel";
import ExecutiveValidationPanel from "../ExecutiveValidationPanel";
import MobileCharts from "./MobileCharts";
import MobileExportFab from "./MobileExportFab";
import MobileFilterSheet from "./MobileFilterSheet";
import MobileKPICarousel from "./MobileKPICarousel";
import MobileStickyKpiBar from "./MobileStickyKpiBar";
import MobileSummaryCards from "./MobileSummaryCards";

type Props = {
  draft: ExecutiveDashboardFilters;
  onChange: (next: ExecutiveDashboardFilters) => void;
  onApply: () => void;
  onClear: () => void;
  data: ExecutiveDashboardBundle | null;
  filterOptions?: ExecutiveFilterOptions | null;
  exportContext: ChartExportContext;
  onExport: (format: "excel" | "pdf" | "csv") => void;
  exportBusy?: boolean;
  emptySlot?: React.ReactNode;
  showContent: boolean;
  loadingSlot?: React.ReactNode;
  errorSlot?: React.ReactNode;
};

export default function ExecutiveMobileV2({
  draft,
  onChange,
  onApply,
  onClear,
  data,
  filterOptions,
  exportContext,
  onExport,
  exportBusy,
  emptySlot,
  showContent,
  loadingSlot,
  errorSlot,
}: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [stickyVisible, setStickyVisible] = useState(false);
  const kpiSentinelRef = useRef<HTMLDivElement>(null);
  const hasKpis = Boolean(data?.overview.kpis.length);

  useEffect(() => {
    const el = kpiSentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setStickyVisible(!entry?.isIntersecting);
      },
      { threshold: 0, rootMargin: "-8px 0px 0px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasKpis]);

  return (
    <div className="ax-exec-mobile-v2 space-y-4">
      <MobileFilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        draft={draft}
        onChange={onChange}
        onApply={onApply}
        onClear={onClear}
        options={filterOptions ?? data?.filterOptions}
      />

      {loadingSlot}
      {errorSlot}

      {showContent && data && (
        <>
          {!data.overview.kpis.length ? (
            emptySlot
          ) : (
            <>
              <MobileStickyKpiBar
                kpis={data.overview.kpis}
                visible={stickyVisible}
              />

              {data.validation && (
                <ExecutiveValidationPanel validation={data.validation} />
              )}

              <MobileKPICarousel
                kpis={data.overview.kpis}
                comparisonLabel={data.comparisonLabel}
                sentinelRef={kpiSentinelRef}
              />

              <MobileCharts
                overview={data.overview}
                byCustomer={data.byCustomer}
                bySupplier={data.bySupplier}
                byProduct={data.byProduct}
                byCollection={data.byCollection}
                byCustomerType={data.byCustomerType}
                bySalesChannel={data.bySalesChannel}
                filteredTransactions={data.filteredTransactions ?? []}
                comparisonLabel={data.comparisonLabel}
                exportContext={exportContext}
              />

              <MobileSummaryCards
                byCustomer={data.byCustomer}
                byProduct={data.byProduct}
              />
            </>
          )}

          <MobileExportFab onExport={onExport} busy={exportBusy} />
        </>
      )}
    </div>
  );
}
