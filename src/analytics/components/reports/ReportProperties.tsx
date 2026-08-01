import type { ReportDefinition, ReportTypeId } from "../../models/reports/ReportDefinition";
import { REPORT_TYPES } from "../../models/reports/ReportDefinition";
import type { ReportLayout } from "../../models/reports/ReportLayout";

type Props = {
  definition: ReportDefinition;
  onChange: (next: ReportDefinition) => void;
};

export default function ReportProperties({ definition, onChange }: Props) {
  const setLayout = (patch: Partial<ReportLayout>) =>
    onChange({ ...definition, layout: { ...definition.layout, ...patch } });

  return (
    <div className="space-y-3">
      <div>
        <span className="ax-rpt-label">Report name</span>
        <input
          className="ax-rpt-input"
          value={definition.name}
          onChange={(e) => onChange({ ...definition, name: e.target.value })}
        />
      </div>
      <div>
        <span className="ax-rpt-label">Report type</span>
        <select
          className="ax-rpt-input"
          value={definition.reportType}
          onChange={(e) =>
            onChange({
              ...definition,
              reportType: e.target.value as ReportTypeId,
            })
          }
        >
          {REPORT_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <span className="ax-rpt-label">Subtitle</span>
        <input
          className="ax-rpt-input"
          value={definition.layout.subtitle ?? ""}
          onChange={(e) => setLayout({ subtitle: e.target.value || null })}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <span className="ax-rpt-label">Page size</span>
          <input
            type="number"
            min={5}
            max={200}
            className="ax-rpt-input"
            value={definition.layout.pageSize}
            onChange={(e) =>
              setLayout({ pageSize: Math.max(5, Number(e.target.value) || 25) })
            }
          />
        </div>
        <div>
          <span className="ax-rpt-label">Row limit</span>
          <input
            type="number"
            min={10}
            max={500}
            className="ax-rpt-input"
            value={definition.limit ?? 100}
            onChange={(e) =>
              onChange({
                ...definition,
                limit: Math.max(10, Number(e.target.value) || 100),
              })
            }
          />
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {(
          [
            ["showHeader", "Show header"],
            ["showFooter", "Show footer"],
            ["showSummaryKpis", "Show KPIs"],
            ["showTotals", "Show totals"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={Boolean(definition.layout[key])}
              onChange={(e) => setLayout({ [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </div>
      <div>
        <span className="ax-rpt-label">Density</span>
        <select
          className="ax-rpt-input"
          value={definition.layout.density}
          onChange={(e) =>
            setLayout({
              density: e.target.value as ReportLayout["density"],
            })
          }
        >
          <option value="comfortable">Comfortable</option>
          <option value="compact">Compact</option>
        </select>
      </div>
    </div>
  );
}
