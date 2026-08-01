import type { ReportDefinition } from "../../models/reports/ReportDefinition";
import ReportColumnSelector from "./ReportColumnSelector";
import ReportFilters from "./ReportFilters";
import ReportGroupSelector from "./ReportGroupSelector";
import ReportMetricSelector from "./ReportMetricSelector";
import ReportProperties from "./ReportProperties";
import ReportSortSelector from "./ReportSortSelector";

type Props = {
  definition: ReportDefinition;
  onChange: (next: ReportDefinition) => void;
};

export default function ReportBuilder({ definition, onChange }: Props) {
  return (
    <div className="ax-exec-card space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-slate-100">Report builder</h2>
        <p className="mt-1 text-xs text-slate-400">
          Configure enterprise reports. Run sends a query to the Universal Query
          Engine only — no local business calculations.
        </p>
      </div>

      <ReportProperties definition={definition} onChange={onChange} />

      <ReportMetricSelector
        selected={definition.metrics}
        onChange={(metrics) => onChange({ ...definition, metrics })}
      />

      <ReportGroupSelector
        selected={definition.groups}
        onChange={(groups) => onChange({ ...definition, groups })}
      />

      <ReportColumnSelector
        columns={definition.columns}
        metricIds={definition.metrics}
        groupIds={definition.groups}
        onChange={(columns) => onChange({ ...definition, columns })}
      />

      <ReportSortSelector
        sort={definition.sort}
        onChange={(sort) => onChange({ ...definition, sort })}
      />

      <div>
        <span className="ax-rpt-label">Filters</span>
        <ReportFilters
          filters={definition.filters}
          onChange={(filters) => onChange({ ...definition, filters })}
        />
      </div>
    </div>
  );
}
