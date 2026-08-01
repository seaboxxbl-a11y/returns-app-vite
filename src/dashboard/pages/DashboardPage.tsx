/**
 * Seaboxx Platform Executive Dashboard (Sprint C4).
 * READ-ONLY aggregation of existing modules + platform activity.
 * Sprint D1: visual polish only.
 */

import { lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import DashboardAlerts from "../components/DashboardAlerts";
import DashboardRecentActivity from "../components/DashboardRecentActivity";
import DashboardSummaryCards from "../components/DashboardSummaryCards";
import DashboardWidgets from "../components/DashboardWidgets";
import { useExecutiveDashboard } from "../hooks/useExecutiveDashboard";

const DashboardCharts = lazy(() => import("../components/DashboardCharts"));

export default function DashboardPage() {
  const nav = useNavigate();
  const { snapshot, loading, error, reload } = useExecutiveDashboard();

  return (
    <div className="sbx-platform sbx-fade-in">
      <div className="sbx-platform-inner max-w-7xl">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="sbx-platform-eyebrow">Seaboxx Platform</p>
            <h1 className="sbx-platform-title">Executive Dashboard</h1>
            <p className="sbx-platform-subtitle">
              Read-only overview across Credit, Payments, Deliveries, Returns &
              Accountant.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="sbx-platform-btn-ghost"
              onClick={() => nav("/activity")}
            >
              Activity
            </button>
            <button
              type="button"
              className="sbx-platform-btn-ghost"
              onClick={() => nav("/notifications")}
            >
              Notifications
            </button>
            <button
              type="button"
              className="sbx-platform-btn"
              onClick={() => void reload()}
            >
              Refresh
            </button>
          </div>
        </header>

        <section>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Quick navigation
          </h2>
          <DashboardWidgets />
        </section>

        {error ? (
          <div className="rounded-xl border border-rose-900/50 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        ) : null}

        {loading && !snapshot ? (
          <div className="sbx-platform-card flex items-center gap-3 text-sm text-slate-400">
            <span className="sbx-spinner border-slate-600 border-t-cyan-400" aria-hidden />
            Loading executive dashboard…
          </div>
        ) : snapshot ? (
          <>
            <p className="text-xs text-slate-500">
              Loaded in {snapshot.tookMs}ms ·{" "}
              {new Date(snapshot.loadedAt).toLocaleString()}
            </p>

            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Summary
              </h2>
              <DashboardSummaryCards summary={snapshot.summary} />
            </section>

            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Critical alerts
              </h2>
              <DashboardAlerts alerts={snapshot.alerts} />
            </section>

            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Trends
              </h2>
              <Suspense
                fallback={
                  <div className="sbx-platform-card text-sm text-slate-400">
                    Loading charts…
                  </div>
                }
              >
                <DashboardCharts charts={snapshot.charts} />
              </Suspense>
            </section>

            <section>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Recent activity
              </h2>
              <DashboardRecentActivity />
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
