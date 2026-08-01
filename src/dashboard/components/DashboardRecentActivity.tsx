/**
 * Recent activity panel — reuses Activity Timeline store (Sprint C4).
 */

import { useState } from "react";
import type { ActivityTimelineEntry } from "../../activity/models/ActivityTimelineTypes";
import { formatActivityTime } from "../../activity/services/activityTimelineQuery";
import { queryActivityTimeline } from "../../activity/services/activityTimelineQuery";

type Props = {
  limit?: number;
};

export default function DashboardRecentActivity({ limit = 12 }: Props) {
  const [selected, setSelected] = useState<ActivityTimelineEntry | null>(null);
  const result = queryActivityTimeline(
    { preset: "all" },
    { offset: 0, limit }
  );

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(240px,0.8fr)]">
      <div className="space-y-2">
        {!result.items.length ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-400">
            No recent platform activity yet.
          </div>
        ) : (
          result.items.map((item) => (
            <button
              key={item.activityId}
              type="button"
              className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                selected?.activityId === item.activityId
                  ? "border-cyan-700/60 bg-cyan-950/30"
                  : "border-slate-800 bg-slate-900/70 hover:border-slate-700"
              }`}
              onClick={() => setSelected(item)}
            >
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                <span>{item.module}</span>
                <span>{item.event}</span>
                <span>{formatActivityTime(item.timestamp)}</span>
              </div>
              <p className="mt-0.5 text-sm font-medium text-slate-100">
                {item.title}
              </p>
              <p className="text-xs text-slate-400 line-clamp-2">
                {item.description}
              </p>
            </button>
          ))
        )}
      </div>
      <aside className="h-fit rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Activity details
        </h3>
        {!selected ? (
          <p className="text-xs text-slate-500">
            Select an activity to view details. Read-only.
          </p>
        ) : (
          <dl className="space-y-2 text-xs">
            <div>
              <dt className="text-slate-500">Title</dt>
              <dd className="text-slate-200">{selected.title}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Description</dt>
              <dd className="text-slate-300">{selected.description}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Customer</dt>
              <dd className="text-slate-300">{selected.customer || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Invoice</dt>
              <dd className="text-slate-300">{selected.invoice || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Performed by</dt>
              <dd className="text-slate-300">{selected.performedBy || "—"}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Event ID</dt>
              <dd className="break-all text-slate-400">
                {selected.platformEventId}
              </dd>
            </div>
          </dl>
        )}
      </aside>
    </div>
  );
}
