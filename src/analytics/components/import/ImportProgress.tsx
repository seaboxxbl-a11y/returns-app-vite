/**
 * Import progress (Sprint A2).
 */

import { memo } from "react";

type ImportProgressProps = {
  percent: number;
  label: string;
  visible: boolean;
};

function ImportProgress({ percent, label, visible }: ImportProgressProps) {
  if (!visible) return null;
  return (
    <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-gray-800">{label}</p>
        <p className="text-sm tabular-nums text-gray-500">{percent}%</p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100">
        <div
          className="h-full rounded-full bg-blue-600 transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
        />
      </div>
      <ol className="mt-4 space-y-1 text-xs text-gray-500">
        <li>Upload File</li>
        <li>Loading workbook…</li>
        <li>Detecting worksheet & headers…</li>
        <li>Mapping columns…</li>
        <li>Reading rows…</li>
        <li>Preview ready</li>
      </ol>
    </div>
  );
}

export default memo(ImportProgress);
