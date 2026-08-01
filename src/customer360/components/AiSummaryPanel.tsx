import type { CustomerAiSummary } from "../models/Customer360Types";

type Props = { aiSummary: CustomerAiSummary };

export default function AiSummaryPanel({ aiSummary }: Props) {
  return (
    <div className="c360-card space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">AI Summary</h3>
        <span className="text-[11px] text-slate-500">
          Insights display only · no AI call
        </span>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-md border border-slate-600 px-2 py-1 text-slate-300">
          {aiSummary.averagePaymentDelayLabel}
        </span>
        <span className="rounded-md border border-slate-600 px-2 py-1 text-slate-300">
          {aiSummary.purchaseTrendLabel}
        </span>
        <span
          className={`rounded-md border px-2 py-1 capitalize ${
            aiSummary.riskLevel === "high"
              ? "border-rose-500/40 text-rose-200"
              : aiSummary.riskLevel === "medium"
                ? "border-amber-500/40 text-amber-200"
                : "border-emerald-500/40 text-emerald-200"
          }`}
        >
          Risk: {aiSummary.riskLevel}
        </span>
      </div>
      {aiSummary.paragraphs.map((p) => (
        <p key={p} className="text-sm text-slate-300">
          {p}
        </p>
      ))}
      <div>
        <span className="c360-label">Top categories</span>
        <p className="text-sm text-slate-300">{aiSummary.topCategories.join(" · ")}</p>
      </div>
    </div>
  );
}
