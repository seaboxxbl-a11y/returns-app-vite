/**
 * Dimension multi-picker — multiple dimensions allowed (Sprint A7).
 */

import {
  COMPARISON_DIMENSIONS,
  type ComparisonDimensionId,
} from "../../models/comparison/ComparisonDimension";

type Props = {
  selected: ComparisonDimensionId[];
  onChange: (next: ComparisonDimensionId[]) => void;
};

export default function ComparisonDimensionPicker({ selected, onChange }: Props) {
  const toggle = (id: ComparisonDimensionId) => {
    if (selected.includes(id)) {
      onChange(selected.filter((x) => x !== id));
    } else {
      onChange([...selected, id]);
    }
  };

  return (
    <div>
      <span className="ax-cmp-label">Dimensions (multi-select)</span>
      <div className="flex flex-wrap gap-1.5">
        {COMPARISON_DIMENSIONS.map((d) => (
          <button
            key={d.id}
            type="button"
            className={`ax-cmp-chip ${selected.includes(d.id) ? "is-on" : ""}`}
            onClick={() => toggle(d.id)}
          >
            {d.label}
          </button>
        ))}
      </div>
    </div>
  );
}
