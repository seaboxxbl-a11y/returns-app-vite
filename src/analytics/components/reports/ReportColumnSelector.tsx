import type { ReportColumn } from "../../models/reports/ReportColumn";
import { REPORT_METRICS } from "../../models/reports/ReportMetric";
import { REPORT_GROUPS } from "../../models/reports/ReportGroup";

type Props = {
  columns: ReportColumn[];
  metricIds: string[];
  groupIds: string[];
  onChange: (next: ReportColumn[]) => void;
};

function buildDefaultColumns(metricIds: string[], groupIds: string[]): ReportColumn[] {
  const cols: ReportColumn[] = [];
  for (const gid of groupIds) {
    const g = REPORT_GROUPS.find((x) => x.id === gid);
    cols.push({
      id: `group:${gid}`,
      label: g?.label ?? gid,
      kind: "group",
      groupKey: gid,
      visible: true,
      align: "left",
    });
  }
  for (const mid of metricIds) {
    const m = REPORT_METRICS.find((x) => x.id === mid);
    cols.push({
      id: `metric:${mid}`,
      label: m?.label ?? mid,
      kind: "metric",
      metricId: m?.id,
      visible: true,
      align: "right",
    });
  }
  return cols;
}

export default function ReportColumnSelector({
  columns,
  metricIds,
  groupIds,
  onChange,
}: Props) {
  const effective =
    columns.length > 0 ? columns : buildDefaultColumns(metricIds, groupIds);

  const toggle = (id: string) => {
    const next = effective.map((c) =>
      c.id === id ? { ...c, visible: !c.visible } : c
    );
    onChange(next);
  };

  const sync = () => {
    onChange(buildDefaultColumns(metricIds, groupIds));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="ax-rpt-label mb-0">Columns</span>
        <button type="button" className="ax-exec-btn-ghost text-xs" onClick={sync}>
          Sync from metrics
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {effective.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`ax-rpt-chip ${c.visible ? "is-on" : ""}`}
            onClick={() => toggle(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
