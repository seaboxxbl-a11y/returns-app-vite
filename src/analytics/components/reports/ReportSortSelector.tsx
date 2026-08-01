import type { ReportSort } from "../../models/reports/ReportDefinition";
import { REPORT_METRICS } from "../../models/reports/ReportMetric";
import { REPORT_GROUPS } from "../../models/reports/ReportGroup";

type Props = {
  sort: ReportSort[];
  onChange: (next: ReportSort[]) => void;
};

export default function ReportSortSelector({ sort, onChange }: Props) {
  const current = sort[0] ?? { columnId: "netRevenue", direction: "desc" as const };
  const options = [
    ...REPORT_GROUPS.map((g) => ({ id: g.id, label: g.label })),
    ...REPORT_METRICS.map((m) => ({ id: m.id, label: m.label })),
  ];

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <div>
        <span className="ax-rpt-label">Sort by</span>
        <select
          className="ax-rpt-input"
          value={current.columnId}
          onChange={(e) =>
            onChange([{ columnId: e.target.value, direction: current.direction }])
          }
        >
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <span className="ax-rpt-label">Direction</span>
        <select
          className="ax-rpt-input"
          value={current.direction}
          onChange={(e) =>
            onChange([
              {
                columnId: current.columnId,
                direction: e.target.value as "asc" | "desc",
              },
            ])
          }
        >
          <option value="desc">Descending</option>
          <option value="asc">Ascending</option>
        </select>
      </div>
    </div>
  );
}
