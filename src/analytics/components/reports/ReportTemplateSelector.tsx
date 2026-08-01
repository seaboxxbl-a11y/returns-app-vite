import type { ReportTemplate } from "../../services/reports/reportTemplateService";
import type { ReportDefinition } from "../../models/reports/ReportDefinition";

type Props = {
  templates: ReportTemplate[];
  onSelect: (definition: ReportDefinition) => void;
};

export default function ReportTemplateSelector({ templates, onSelect }: Props) {
  return (
    <div className="ax-exec-card space-y-2">
      <h3 className="text-sm font-semibold text-slate-100">Templates</h3>
      <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
        {templates.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              className="w-full rounded-lg border border-slate-700/60 bg-slate-950/40 px-2.5 py-2 text-left hover:border-cyan-500/40"
              onClick={() => onSelect(t.definition)}
            >
              <p className="text-sm text-slate-100">{t.name}</p>
              <p className="text-[11px] text-slate-500">{t.description}</p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
