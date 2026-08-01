/**
 * Metric multi-picker (Sprint A7).
 */

import {
  COMPARISON_METRICS,
  type ComparisonMetricId,
} from "../../models/comparison/ComparisonMetric";

type Props = {
  selected: ComparisonMetricId[];
  onChange: (next: ComparisonMetricId[]) => void;
};

export default function ComparisonMetricPicker({ selected, onChange }: Props) {
  const toggle = (id: ComparisonMetricId) => {
    if (selected.includes(id)) {
      onChange(selected.filter((x) => x !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  return (
    <div>
      <span className="ax-cmp-label">Metrics</span>
      <div className="flex flex-wrap gap-1.5">
        {COMPARISON_METRICS.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`ax-cmp-chip ${selected.includes(m.id) ? "is-on" : ""}`}
            onClick={() => toggle(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}
