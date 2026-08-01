import type { AuditTimeline } from "../models/AuditTypes";
import { formatAuditTimestamp } from "../utils/dateRange";

type Props = {
  timeline: AuditTimeline | null;
  emptyLabel?: string;
};

export default function AuditTimelineView({ timeline, emptyLabel }: Props) {
  if (!timeline || timeline.items.length === 0) {
    return (
      <div className="ax-audit-card text-sm text-slate-400">
        {emptyLabel ?? "No timeline events for this subject."}
      </div>
    );
  }

  return (
    <div className="ax-audit-card">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">
          {timeline.kind} timeline · {timeline.subjectLabel}
        </h3>
        <span className="text-xs text-slate-500">{timeline.items.length} events</span>
      </div>
      <div className="ax-audit-timeline">
        {timeline.items.map((item) => (
          <div
            key={item.event.id}
            className={`ax-audit-tl-item is-${item.tone}`}
          >
            <p className="text-sm font-medium text-slate-100">{item.title}</p>
            <p className="text-xs text-slate-400">{item.description}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              {formatAuditTimestamp(item.event.timestamp)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
