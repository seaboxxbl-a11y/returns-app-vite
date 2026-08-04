/**
 * Sticky KPI strip while scrolling — Revenue / Margin / Invoices (display only).
 */

import { memo } from "react";
import type { AnalyticsKPI } from "../../../services/query/queryTypes";
import { formatAnalyticsValue } from "../../../utils/formatAnalytics";

type Props = {
  kpis: AnalyticsKPI[];
  visible: boolean;
};

function pick(kpis: AnalyticsKPI[], id: string): AnalyticsKPI | undefined {
  return kpis.find((k) => String(k.id) === id);
}

function fmt(kpi: AnalyticsKPI | undefined): string {
  if (!kpi) return "—";
  if (kpi.format === "percent")
    return formatAnalyticsValue(kpi.value, "percent");
  if (kpi.format === "integer")
    return formatAnalyticsValue(kpi.value, "integer");
  if (kpi.format === "currency")
    return formatAnalyticsValue(kpi.value, "currency");
  return formatAnalyticsValue(kpi.value, "number");
}

function MobileStickyKpiBarInner({ kpis, visible }: Props) {
  const revenue = pick(kpis, "grossRevenue") ?? pick(kpis, "netRevenue");
  const margin = pick(kpis, "margin");
  const invoices = pick(kpis, "invoices");

  return (
    <div
      className={`ax-exec-m-sticky-kpi ${visible ? "is-visible" : ""}`}
      aria-hidden={!visible}
    >
      <div className="ax-exec-m-sticky-kpi-item">
        <span>Revenue</span>
        <strong>{fmt(revenue)}</strong>
      </div>
      <div className="ax-exec-m-sticky-kpi-item">
        <span>Margin</span>
        <strong>{fmt(margin)}</strong>
      </div>
      <div className="ax-exec-m-sticky-kpi-item">
        <span>Invoices</span>
        <strong>{fmt(invoices)}</strong>
      </div>
    </div>
  );
}

const MobileStickyKpiBar = memo(MobileStickyKpiBarInner);
export default MobileStickyKpiBar;
