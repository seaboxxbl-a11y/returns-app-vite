import {
  REPORT_METRICS,
  type ReportMetricId,
} from "../../models/reports/ReportMetric";

type Props = {
  selected: ReportMetricId[];
  onChange: (next: ReportMetricId[]) => void;
};

export default function ReportMetricSelector({ selected, onChange }: Props) {
  const toggle = (id: ReportMetricId) => {
    onChange(
      selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]
    );
  };

  return (
    <div>
      <span className="ax-rpt-label">Metrics</span>
      <div className="flex flex-wrap gap-1.5">
        {REPORT_METRICS.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`ax-rpt-chip ${selected.includes(m.id) ? "is-on" : ""}`}
            onClick={() => toggle(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}
