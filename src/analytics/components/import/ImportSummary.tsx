/**
 * Import summary panel (Sprint A2).
 */

import { memo } from "react";
import type { AnalyticsImportSummary } from "../../models/import";

type ImportSummaryProps = {
  summary: AnalyticsImportSummary | null;
};

function ImportSummaryPanel({ summary }: ImportSummaryProps) {
  if (!summary) return null;
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-900">Import Summary</h3>
      <p className="mt-1 text-xs text-gray-500">{summary.message}</p>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Imported" value={summary.imported} />
        <Stat label="Updated" value={summary.updated} />
        <Stat label="Skipped" value={summary.skipped} />
        <Stat label="Rejected" value={summary.rejected} />
        <Stat label="Duplicates" value={summary.duplicateRecords} />
        <Stat label="Validation Errors" value={summary.validationErrors} />
      </dl>
      <p className="mt-3 text-xs text-gray-400">
        Elapsed time: {(summary.elapsedMs / 1000).toFixed(1)}s · Status:{" "}
        {summary.status}
      </p>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs text-gray-400">{label}</dt>
      <dd className="font-medium tabular-nums text-gray-800">{value}</dd>
    </div>
  );
}

export default memo(ImportSummaryPanel);
