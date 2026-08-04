/**
 * Executive toolbar (Sprint A6) — refresh, import, exports.
 */

import { Link } from "react-router-dom";
import { usePlatformPermissions } from "../../../platform/PlatformPermissionsContext";

type Props = {
  usingDemoData?: boolean;
  onRefresh?: () => void;
  onExport?: (format: "excel" | "pdf" | "csv") => void;
  exportBusy?: boolean;
  /** When true, hide Excel/PDF/CSV (mobile FAB handles exports). */
  hideExports?: boolean;
};

export default function ExecutiveToolbar({
  usingDemoData,
  onRefresh,
  onExport,
  exportBusy,
  hideExports = false,
}: Props) {
  const { can } = usePlatformPermissions();

  return (
    <div className="flex flex-wrap items-center gap-2">
      {usingDemoData && (
        <span className="rounded-full bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-300 ring-1 ring-amber-500/30">
          Demo data via Query Engine
        </span>
      )}
      <button type="button" onClick={onRefresh} className="ax-exec-btn-ghost">
        Refresh
      </button>
      {!hideExports && (
        <>
          <button
            type="button"
            disabled={exportBusy || !onExport}
            onClick={() => onExport?.("excel")}
            className="ax-exec-btn-ghost disabled:opacity-40"
          >
            Excel
          </button>
          <button
            type="button"
            disabled={exportBusy || !onExport}
            onClick={() => onExport?.("pdf")}
            className="ax-exec-btn-ghost disabled:opacity-40"
          >
            PDF
          </button>
          <button
            type="button"
            disabled={exportBusy || !onExport}
            onClick={() => onExport?.("csv")}
            className="ax-exec-btn-ghost disabled:opacity-40"
          >
            CSV
          </button>
        </>
      )}
      {can("analyticsImport") && (
        <Link to="/analytics/import-centre" className="ax-exec-btn-ghost">
          Import Centre
        </Link>
      )}
      {can("analytics") && (
        <Link to="/analytics/data-quality" className="ax-exec-btn-ghost">
          Data Quality
        </Link>
      )}
    </div>
  );
}
