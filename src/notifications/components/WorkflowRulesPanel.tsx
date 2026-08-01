import { useWorkflowRules } from "../hooks/useWorkflowRules";
import { NOTIFICATION_SOURCE_LABELS } from "../utils/labels";

export default function WorkflowRulesPanel() {
  const { rules, toggle } = useWorkflowRules();

  return (
    <div className="ntf-card space-y-2">
      <h3 className="text-sm font-semibold text-slate-100">Workflow rules</h3>
      <p className="text-xs text-slate-500">
        Rule → Condition → Action · Priority · Enabled
      </p>
      <ul className="max-h-80 space-y-2 overflow-y-auto">
        {rules.map((r) => (
          <li
            key={r.id}
            className="rounded-lg border border-slate-700/50 bg-slate-950/40 px-3 py-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm text-slate-100">{r.name}</p>
                <p className="text-[11px] text-slate-500">
                  {NOTIFICATION_SOURCE_LABELS[r.source]} · {r.eventType} ·{" "}
                  {r.priority}
                </p>
              </div>
              <button
                type="button"
                className={r.enabled ? "ntf-btn" : "ntf-btn-ghost"}
                onClick={() => toggle(r.id)}
              >
                {r.enabled ? "On" : "Off"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
