/**
 * Swipeable KPI carousel — same KPI values as desktop cards (display only).
 */

import { memo, useRef, useState, type RefObject } from "react";
import type { AnalyticsKPI } from "../../../services/query/queryTypes";
import { formatAnalyticsValue } from "../../../utils/formatAnalytics";

type Props = {
  kpis: AnalyticsKPI[];
  comparisonLabel?: string | null;
  sentinelRef?: RefObject<HTMLDivElement | null>;
};

const ORDER = [
  "netRevenue",
  "grossRevenue",
  "creditNotes",
  "margin",
  "marginPercent",
  "invoices",
  "tickets",
  "clients",
  "averageTicket",
  "quantity",
];

const TITLES: Record<string, string> = {
  netRevenue: "Net Revenue",
  grossRevenue: "Revenue HT",
  creditNotes: "Credit Notes",
  margin: "Margin",
  marginPercent: "Margin %",
  invoices: "Invoices",
  tickets: "Tickets",
  clients: "Active Customers",
  averageTicket: "Average Basket",
  quantity: "Quantity Sold",
};

function formatValue(kpi: AnalyticsKPI, value: number): string {
  if (kpi.format === "percent") return formatAnalyticsValue(value, "percent");
  if (kpi.format === "integer") return formatAnalyticsValue(value, "integer");
  if (kpi.format === "currency") return formatAnalyticsValue(value, "currency");
  if (String(kpi.id) === "quantity") {
    return formatAnalyticsValue(value, "quantity");
  }
  return formatAnalyticsValue(value, "number");
}

function MobileKPICarouselInner({
  kpis,
  comparisonLabel,
  sentinelRef,
}: Props) {
  const byId = new Map(kpis.map((k) => [k.id, k]));
  const ordered = ORDER.map((id) => byId.get(id)).filter(
    Boolean
  ) as AnalyticsKPI[];
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const w = el.clientWidth || 1;
    setIndex(Math.round(el.scrollLeft / w));
  };

  return (
    <div className="ax-exec-m-kpi-wrap space-y-2">
      <div ref={sentinelRef} className="h-px w-full" aria-hidden />
      {comparisonLabel && (
        <p className="px-0.5 text-xs text-amber-200/90">
          Comparison: {comparisonLabel} — current vs previous on each card
        </p>
      )}
      <div
        ref={scrollerRef}
        className="ax-exec-m-kpi-carousel"
        onScroll={onScroll}
      >
        {ordered.map((kpi) => {
          const growth = kpi.growthPercent;
          const up = growth != null && growth >= 0;
          const down = growth != null && growth < 0;
          const hasPrev =
            kpi.previousValue != null && Number.isFinite(kpi.previousValue);
          return (
            <article
              key={String(kpi.id)}
              className="ax-exec-card ax-exec-m-kpi-slide"
            >
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                {TITLES[String(kpi.id)] || kpi.label}
              </p>
              <p className="mt-3 text-2xl font-semibold tabular-nums text-slate-50">
                {formatValue(kpi, kpi.value)}
              </p>
              {hasPrev && (
                <p className="mt-1 text-sm tabular-nums text-slate-400">
                  vs {formatValue(kpi, kpi.previousValue as number)}
                </p>
              )}
              <p
                className={`mt-3 text-sm font-medium tabular-nums ${
                  up
                    ? "text-emerald-400"
                    : down
                      ? "text-rose-400"
                      : "text-slate-500"
                }`}
              >
                {growth == null
                  ? "—"
                  : `${up ? "▲" : "▼"} ${Math.abs(growth).toFixed(1)}%`}
              </p>
            </article>
          );
        })}
      </div>
      <div className="flex justify-center gap-1.5" aria-hidden>
        {ordered.map((kpi, i) => (
          <span
            key={String(kpi.id)}
            className={`h-1.5 rounded-full transition-all ${
              i === index ? "w-4 bg-cyan-400" : "w-1.5 bg-slate-600"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

const MobileKPICarousel = memo(MobileKPICarouselInner);
export default MobileKPICarousel;
