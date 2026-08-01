/**
 * Period picker for one comparison side (Sprint A7).
 */

import {
  COMPARISON_PERIOD_PRESETS,
  type ComparisonPeriod,
  type ComparisonPeriodPreset,
} from "../../models/comparison/ComparisonPeriod";

type Props = {
  label: string;
  value: ComparisonPeriod;
  onChange: (next: ComparisonPeriod) => void;
};

export default function ComparisonPeriodPicker({ label, value, onChange }: Props) {
  const setPreset = (preset: ComparisonPeriodPreset) => {
    onChange({
      ...value,
      preset,
      label: COMPARISON_PERIOD_PRESETS.find((p) => p.id === preset)?.label ?? preset,
    });
  };

  return (
    <div className="space-y-2">
      <span className="ax-cmp-label">{label}</span>
      <select
        className="ax-cmp-input"
        value={value.preset}
        onChange={(e) => setPreset(e.target.value as ComparisonPeriodPreset)}
      >
        {COMPARISON_PERIOD_PRESETS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>

      {value.preset === "custom" ? (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="ax-cmp-label">From</span>
            <input
              type="date"
              className="ax-cmp-input"
              value={value.dateFrom ?? ""}
              onChange={(e) =>
                onChange({ ...value, dateFrom: e.target.value || null })
              }
            />
          </div>
          <div>
            <span className="ax-cmp-label">To</span>
            <input
              type="date"
              className="ax-cmp-input"
              value={value.dateTo ?? ""}
              onChange={(e) =>
                onChange({ ...value, dateTo: e.target.value || null })
              }
            />
          </div>
        </div>
      ) : null}

      {value.preset === "multipleMonths" || value.preset === "groupedMonths" ? (
        <div>
          <span className="ax-cmp-label">Months (YYYY-MM, comma-separated)</span>
          <input
            className="ax-cmp-input"
            placeholder="2026-01,2026-02,2026-03"
            value={(value.months ?? []).join(",")}
            onChange={(e) =>
              onChange({
                ...value,
                months: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
        </div>
      ) : null}

      {value.preset === "groupedYears" ? (
        <div>
          <span className="ax-cmp-label">Years (comma-separated)</span>
          <input
            className="ax-cmp-input"
            placeholder="2024,2025,2026"
            value={(value.years ?? []).join(",")}
            onChange={(e) =>
              onChange({
                ...value,
                years: e.target.value
                  .split(",")
                  .map((s) => Number(s.trim()))
                  .filter((n) => Number.isFinite(n)),
              })
            }
          />
        </div>
      ) : null}
    </div>
  );
}
