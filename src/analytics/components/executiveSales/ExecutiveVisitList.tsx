import { Link } from "react-router-dom";
import type {
  CustomerVisitRow,
  VisitPriority,
} from "../../services/executive/executiveSalesIntelligenceTypes";

function badgeClass(p: VisitPriority): string {
  return `ax-esi-badge ax-esi-badge--${p}`;
}

export default function ExecutiveVisitList({
  rows,
}: {
  rows: CustomerVisitRow[];
}) {
  if (!rows.length) {
    return <p className="text-sm text-slate-400">No visits flagged today.</p>;
  }

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <Link
          key={row.key}
          to={`/analytics/customers/${encodeURIComponent(row.key)}?name=${encodeURIComponent(row.customer)}`}
          className="ax-esi-list-row"
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-100">
              {row.customer}
            </p>
            <p className="text-xs text-slate-400">{row.reason}</p>
          </div>
          <span className={badgeClass(row.priority)}>{row.priority}</span>
        </Link>
      ))}
    </div>
  );
}
