/**
 * Data Quality — read-only admin checks (V1).
 */

import { useCallback, useEffect, useState } from "react";
import AnalyticsWorkspaceLayout, {
  AnalyticsSection,
} from "../components/AnalyticsWorkspaceLayout";
import { useAnalyticsLabels } from "../labels/useAnalyticsLabels";
import {
  loadDataQualityReport,
  type DataQualityReport,
} from "../services/dataQualityService";

export default function DataQualityPage() {
  const analyticsLabels = useAnalyticsLabels();
  const [report, setReport] = useState<DataQualityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const labels = analyticsLabels.pages.dataQuality;

  const reload = useCallback(async (fresh = false) => {
    setLoading(true);
    setError(null);
    try {
      setReport(await loadDataQualityReport({ skipCache: fresh }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload(false);
  }, [reload]);

  return (
    <AnalyticsWorkspaceLayout
      title={labels.title}
      subtitle={labels.subtitle}
      toolbar={
        <button
          type="button"
          className="ax-exec-btn"
          onClick={() => void reload(true)}
        >
          Rescan
        </button>
      }
    >
      {loading && (
        <p className="text-sm text-slate-400">Scanning imported facts…</p>
      )}
      {error && (
        <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
          {error}
        </p>
      )}

      {report && !loading && (
        <AnalyticsSection>
          <div className="ax-exec-card mb-4 text-sm text-slate-300">
            Scanned {report.scannedAt.slice(0, 19).replace("T", " ")} ·{" "}
            {report.totalFacts.toLocaleString()} facts ·{" "}
            {report.salesFacts.toLocaleString()} sales rows
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {report.issues.map((issue) => (
              <article key={issue.id} className="ax-exec-card space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-100">
                    {issue.label}
                  </h3>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium tabular-nums ${
                      issue.severity === "error"
                        ? "bg-rose-500/20 text-rose-200"
                        : issue.severity === "warning"
                          ? "bg-amber-500/20 text-amber-100"
                          : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    {issue.count}
                  </span>
                </div>
                {issue.samples.length > 0 ? (
                  <ul className="list-inside list-disc text-xs text-slate-400">
                    {issue.samples.map((s) => (
                      <li key={s} className="truncate">
                        {s}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-emerald-400/90">No issues found</p>
                )}
              </article>
            ))}
          </div>
        </AnalyticsSection>
      )}
    </AnalyticsWorkspaceLayout>
  );
}
