/**
 * Comparison builder panel (Sprint A7).
 */

import type { ComparisonRequest } from "../../models/comparison/ComparisonRequest";
import ComparisonDimensionPicker from "./ComparisonDimensionPicker";
import ComparisonFilterBar from "./ComparisonFilterBar";
import ComparisonMetricPicker from "./ComparisonMetricPicker";
import ComparisonPeriodPicker from "./ComparisonPeriodPicker";

type Props = {
  request: ComparisonRequest;
  onChange: (next: ComparisonRequest) => void;
};

export default function ComparisonBuilder({ request, onChange }: Props) {
  return (
    <div className="ax-exec-card space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-slate-100">Comparison builder</h2>
        <p className="mt-1 text-xs text-slate-400">
          Configure any period, entity, or multi-dimension comparison. Run sends a
          request to the Query Engine only.
        </p>
      </div>

      <div>
        <span className="ax-cmp-label">Name</span>
        <input
          className="ax-cmp-input"
          value={request.name ?? ""}
          placeholder="Optional label"
          onChange={(e) => onChange({ ...request, name: e.target.value })}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ComparisonPeriodPicker
          label="Period A"
          value={request.periodA}
          onChange={(periodA) => onChange({ ...request, periodA })}
        />
        <ComparisonPeriodPicker
          label="Period B"
          value={request.periodB ?? { preset: "lastMonth", label: "Last Month" }}
          onChange={(periodB) => onChange({ ...request, periodB })}
        />
      </div>

      <ComparisonMetricPicker
        selected={request.metrics}
        onChange={(metrics) => onChange({ ...request, metrics })}
      />

      <ComparisonDimensionPicker
        selected={request.dimensions}
        onChange={(dimensions) => onChange({ ...request, dimensions })}
      />

      <ComparisonFilterBar
        mode={request.mode}
        filtersA={request.filtersA}
        filtersB={request.filtersB ?? {}}
        onModeChange={(mode) => onChange({ ...request, mode })}
        onChangeA={(filtersA) => onChange({ ...request, filtersA })}
        onChangeB={(filtersB) => onChange({ ...request, filtersB })}
      />
    </div>
  );
}
