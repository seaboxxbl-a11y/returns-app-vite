/**
 * Critical alerts panel (Sprint C4).
 */

import { Link } from "react-router-dom";
import type { DashboardAlertItem } from "../models/DashboardMetrics";

type Props = {
  alerts: DashboardAlertItem[];
};

export default function DashboardAlerts({ alerts }: Props) {
  if (!alerts.length) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-400">
        No critical alerts right now.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {alerts.map((a) => (
        <div
          key={a.id}
          className={`rounded-xl border px-4 py-3 ${
            a.severity === "critical"
              ? "border-rose-900/60 bg-rose-950/30"
              : a.severity === "warning"
                ? "border-amber-900/50 bg-amber-950/20"
                : "border-slate-800 bg-slate-900/70"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-100">{a.title}</p>
              <p className="mt-0.5 text-xs text-slate-400">{a.description}</p>
            </div>
            {a.href ? (
              <Link
                to={a.href}
                className="shrink-0 text-xs text-cyan-400 hover:text-cyan-300"
              >
                Open
              </Link>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
