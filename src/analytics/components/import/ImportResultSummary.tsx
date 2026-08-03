/**
 * Import action summary after commit (Sprint A4).
 */

import { memo } from "react";
import type { ImportResult } from "../../models/import/ImportResult";

type ImportSummaryPanelProps = {
  result: ImportResult;
};

function ImportSummaryA4({ result }: ImportSummaryPanelProps) {
  const s = result.statistics;
  const hasErrors = result.errors.length > 0;
  return (
    <section
      className={`rounded-xl border bg-white p-5 shadow-sm ${
        hasErrors ? "border-red-200" : "border-green-100"
      }`}
    >
      <h3 className="text-sm font-semibold text-gray-900">Import Summary</h3>
      <p
        className={`mt-1 text-xs ${
          hasErrors ? "text-red-700" : "text-gray-500"
        }`}
      >
        {result.message}
      </p>
      {hasErrors ? (
        <ul className="mt-3 max-h-40 space-y-1 overflow-auto text-xs text-red-700">
          {result.errors.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ul>
      ) : null}
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Imported" value={s.rowsImported} />
        <Stat label="Updated" value={s.rowsUpdated} />
        <Stat label="Skipped" value={s.rowsSkipped} />
        <Stat label="Duplicates" value={s.duplicatesPrevented} />
        <Stat label="Warnings" value={s.warnings} />
        <Stat label="Errors" value={s.errors} />
      </dl>
      <p className="mt-3 text-xs text-gray-400">
        Duration {(s.durationMs / 1000).toFixed(1)}s · Job {result.jobId}
      </p>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs text-gray-400">{label}</dt>
      <dd className="font-medium tabular-nums text-gray-900">{value}</dd>
    </div>
  );
}

export default memo(ImportSummaryA4);
