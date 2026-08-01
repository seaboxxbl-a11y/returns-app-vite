/**
 * Import toolbar — placeholder actions (Sprint A2).
 */

import { memo } from "react";
import type { AnalyticsImportMode } from "../../config/importModes";
import { IMPORT_MODE_DEFINITIONS } from "../../config/importModes";

type ImportToolbarProps = {
  mode: AnalyticsImportMode;
  onModeChange: (mode: AnalyticsImportMode) => void;
  onRefresh: () => void;
  onShowHistory: () => void;
};

function ImportToolbar({
  mode,
  onModeChange,
  onRefresh,
  onShowHistory,
}: ImportToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onShowHistory}
        className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50"
      >
        Import History
      </button>
      <button
        type="button"
        disabled
        title="Placeholder"
        className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-gray-400 ring-1 ring-gray-200 disabled:cursor-not-allowed"
      >
        Import Settings
      </button>
      <label className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm text-gray-700 ring-1 ring-gray-200">
        <span className="font-medium">Import Mode</span>
        <select
          value={mode}
          onChange={(e) => onModeChange(e.target.value as AnalyticsImportMode)}
          className="rounded border-0 bg-transparent text-sm outline-none"
          aria-label="Import mode"
        >
          {IMPORT_MODE_DEFINITIONS.map((d) => (
            <option key={d.mode} value={d.mode}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={onRefresh}
        className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50"
      >
        Refresh
      </button>
      <button
        type="button"
        disabled
        title="Placeholder"
        className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-gray-400 ring-1 ring-gray-200 disabled:cursor-not-allowed"
      >
        Help
      </button>
    </div>
  );
}

export default memo(ImportToolbar);
