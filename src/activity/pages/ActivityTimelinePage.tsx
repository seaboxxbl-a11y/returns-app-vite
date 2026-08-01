/**
 * Global Activity Timeline page (Sprint C2).
 * Read-only. Newest first. Infinite scroll. Details panel only.
 */

import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useActivityTimeline } from "../hooks/useActivityTimeline";
import type {
  ActivityModule,
  ActivitySeverity,
} from "../models/ActivityTimelineTypes";
import { formatActivityTime } from "../services/activityTimelineQuery";
import "./activity.css";

const MODULES: ActivityModule[] = [
  "creditControl",
  "payments",
  "deliveries",
  "returns",
  "accountant",
  "analytics",
  "platform",
];

const SEVERITIES: ActivitySeverity[] = [
  "information",
  "success",
  "warning",
  "critical",
  "system",
];

export default function ActivityTimelinePage() {
  const nav = useNavigate();
  const timeline = useActivityTimeline();
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          timeline.loadMore();
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [timeline.loadMore]);

  return (
    <div className="act-shell">
      <div className="act-inner">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="sbx-platform-eyebrow">
              Seaboxx Platform
            </p>
            <h1 className="sbx-platform-title">
              Activity Timeline
            </h1>
            <p className="sbx-platform-subtitle">
              Read-only platform activity across Credit Control, Payments, Deliveries,
              Returns & Accountant.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="act-btn-ghost"
              onClick={() => nav("/notifications")}
            >
              Notifications
            </button>
            <button
              type="button"
              className="act-btn-ghost"
              onClick={() => nav("/audit")}
            >
              Audit
            </button>
            <button
              type="button"
              className="act-btn-ghost"
              onClick={() => timeline.reload()}
            >
              Refresh
            </button>
          </div>
        </header>

        <div className="act-card space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div>
              <span className="act-label">Period</span>
              <select
                className="act-input"
                value={timeline.filters.preset ?? "thisMonth"}
                onChange={(e) =>
                  timeline.updateFilters({
                    preset: e.target.value as typeof timeline.filters.preset,
                  })
                }
              >
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="thisWeek">This Week</option>
                <option value="thisMonth">This Month</option>
                <option value="all">All</option>
              </select>
            </div>
            <div>
              <span className="act-label">Module</span>
              <select
                className="act-input"
                value={timeline.filters.module ?? ""}
                onChange={(e) =>
                  timeline.updateFilters({
                    module: (e.target.value || null) as ActivityModule | null,
                  })
                }
              >
                <option value="">All modules</option>
                {MODULES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="act-label">Severity</span>
              <select
                className="act-input"
                value={timeline.filters.severity ?? ""}
                onChange={(e) =>
                  timeline.updateFilters({
                    severity: (e.target.value || null) as ActivitySeverity | null,
                  })
                }
              >
                <option value="">All severities</option>
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="act-label">Search</span>
              <input
                className="act-input"
                placeholder="Search activity…"
                value={timeline.filters.searchText ?? ""}
                onChange={(e) =>
                  timeline.updateFilters({ searchText: e.target.value || null })
                }
              />
            </div>
            <div>
              <span className="act-label">Customer</span>
              <input
                className="act-input"
                placeholder="Customer…"
                value={timeline.filters.customer ?? ""}
                onChange={(e) =>
                  timeline.updateFilters({ customer: e.target.value || null })
                }
              />
            </div>
            <div>
              <span className="act-label">Invoice</span>
              <input
                className="act-input"
                placeholder="Invoice…"
                value={timeline.filters.invoice ?? ""}
                onChange={(e) =>
                  timeline.updateFilters({ invoice: e.target.value || null })
                }
              />
            </div>
            <div>
              <span className="act-label">User</span>
              <input
                className="act-input"
                placeholder="Performed by…"
                value={timeline.filters.user ?? ""}
                onChange={(e) =>
                  timeline.updateFilters({ user: e.target.value || null })
                }
              />
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          {timeline.items.length} shown of {timeline.total} · {timeline.tookMs}ms
        </p>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.85fr)]">
          <div className="space-y-2">
            {timeline.loading ? (
              <div className="act-card text-sm text-slate-400">Loading activity…</div>
            ) : timeline.items.length === 0 ? (
              <div className="act-card text-sm text-slate-400">
                No activity yet. Entries appear when business modules publish platform
                events.
              </div>
            ) : (
              timeline.items.map((item) => (
                <button
                  key={item.activityId}
                  type="button"
                  className={`act-item w-full text-left ${
                    timeline.selected?.activityId === item.activityId
                      ? "is-selected"
                      : ""
                  }`}
                  onClick={() => timeline.select(item)}
                >
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className={`act-badge ${item.severity}`}>{item.severity}</span>
                    <span className="text-[11px] text-slate-500">{item.module}</span>
                    <span className="text-[11px] text-slate-600">{item.event}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-100">{item.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-400">{item.description}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {formatActivityTime(item.timestamp)}
                    {item.performedBy ? ` · ${item.performedBy}` : ""}
                  </p>
                </button>
              ))
            )}
            <div ref={sentinelRef} className="h-6" />
            {timeline.loadingMore ? (
              <p className="text-center text-xs text-slate-500">Loading more…</p>
            ) : null}
            {!timeline.hasMore && timeline.items.length > 0 ? (
              <p className="text-center text-xs text-slate-600">End of timeline</p>
            ) : null}
          </div>

          <aside className="act-card act-detail h-fit xl:sticky xl:top-4">
            <h2 className="mb-3 text-sm font-semibold text-slate-100">Details</h2>
            {!timeline.selected ? (
              <p className="text-xs text-slate-500">
                Select an activity to view details. Read-only — no edits.
              </p>
            ) : (
              <dl>
                <dt>Title</dt>
                <dd>{timeline.selected.title}</dd>
                <dt>Description</dt>
                <dd>{timeline.selected.description}</dd>
                <dt>Module</dt>
                <dd>{timeline.selected.module}</dd>
                <dt>Event</dt>
                <dd>{timeline.selected.event}</dd>
                <dt>Severity</dt>
                <dd>{timeline.selected.severity}</dd>
                <dt>Timestamp</dt>
                <dd>{formatActivityTime(timeline.selected.timestamp)}</dd>
                <dt>Customer</dt>
                <dd>{timeline.selected.customer || "—"}</dd>
                <dt>Invoice</dt>
                <dd>{timeline.selected.invoice || "—"}</dd>
                <dt>Performed by</dt>
                <dd>{timeline.selected.performedBy || "—"}</dd>
                <dt>Reference</dt>
                <dd>{timeline.selected.referenceId || "—"}</dd>
                <dt>Activity ID</dt>
                <dd>{timeline.selected.activityId}</dd>
                <dt>Platform Event ID</dt>
                <dd>{timeline.selected.platformEventId}</dd>
              </dl>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
