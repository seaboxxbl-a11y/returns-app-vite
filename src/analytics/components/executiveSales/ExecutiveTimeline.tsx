import type { ExecutiveTimelineEvent } from "../../services/executive/executiveSalesIntelligenceTypes";
import { formatAnalyticsValue } from "../../utils/formatAnalytics";

const KIND_LABEL: Record<ExecutiveTimelineEvent["kind"], string> = {
  large_customer: "Large customer",
  revenue_increase: "Revenue increase",
  revenue_drop: "Revenue drop",
  first_purchase: "First purchase",
  last_purchase: "Last purchase",
  lost_customer: "Lost customer",
  recovered_customer: "Recovered customer",
};

export default function ExecutiveTimeline({
  events,
}: {
  events: ExecutiveTimelineEvent[];
}) {
  if (!events.length) {
    return <p className="text-sm text-slate-400">No recent events.</p>;
  }

  return (
    <div className="ax-esi-timeline">
      {events.map((ev) => (
        <article key={ev.id} className="ax-esi-timeline-item">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase text-cyan-300/80">
              {KIND_LABEL[ev.kind]}
            </span>
            <span className="text-[10px] tabular-nums text-slate-500">
              {ev.date.slice(0, 10)}
            </span>
          </div>
          <p className="mt-1 text-sm font-medium text-slate-100">{ev.title}</p>
          <p className="text-xs text-slate-400">{ev.detail}</p>
          {ev.amount != null && ev.amount > 0 ? (
            <p className="mt-1 text-xs tabular-nums text-slate-300">
              {formatAnalyticsValue(ev.amount, "currency")}
            </p>
          ) : null}
        </article>
      ))}
    </div>
  );
}
