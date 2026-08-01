/**
 * Executive toolbar (Sprint A6).
 */

import { Link } from "react-router-dom";

type Props = {
  usingDemoData?: boolean;
  onRefresh?: () => void;
};

export default function ExecutiveToolbar({ usingDemoData, onRefresh }: Props) {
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
      <Link to="/analytics/import-centre" className="ax-exec-btn-ghost">
        Import Centre
      </Link>
    </div>
  );
}
