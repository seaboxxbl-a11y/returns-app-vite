/**
 * Final import success dialog (Sprint A4).
 */

import { memo } from "react";
import type { ImportResult } from "../../models/import/ImportResult";
import { ANALYTICS_IMPORT_SOURCE_LABELS } from "../../models/import";

type ImportSuccessDialogProps = {
  result: ImportResult;
  onClose: () => void;
};

function ImportSuccessDialog({ result, onClose }: ImportSuccessDialogProps) {
  const s = result.statistics;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import completed"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
      >
        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
          {ANALYTICS_IMPORT_SOURCE_LABELS[result.importType]}
        </p>
        <h2 className="mt-1 text-xl font-semibold text-green-800">Completed</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <Row label="Rows Read" value={s.rowsScanned} />
          <Row label="Imported" value={s.rowsImported} />
          <Row label="Updated" value={s.rowsUpdated} />
          <Row label="Skipped" value={s.rowsSkipped} />
          <Row label="Duplicates Prevented" value={s.duplicatesPrevented} />
          <Row
            label="Duration"
            value={`${(s.durationMs / 1000).toFixed(1)} seconds`}
          />
        </dl>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Close
        </button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-gray-50 py-1.5">
      <dt className="text-gray-500">{label}</dt>
      <dd className="font-medium tabular-nums text-gray-900">{value}</dd>
    </div>
  );
}

export default memo(ImportSuccessDialog);
