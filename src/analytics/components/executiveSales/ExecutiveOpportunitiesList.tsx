import type { ExecutiveOpportunity } from "../../services/executive/executiveSalesIntelligenceTypes";

export default function ExecutiveOpportunitiesList({
  rows,
}: {
  rows: ExecutiveOpportunity[];
}) {
  if (!rows.length) {
    return <p className="text-sm text-slate-400">No opportunities detected.</p>;
  }

  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.id} className="ax-exec-card p-3">
          <p className="text-sm font-medium text-cyan-100">{row.title}</p>
          <p className="mt-1 text-xs text-slate-400">{row.detail}</p>
        </li>
      ))}
    </ul>
  );
}
