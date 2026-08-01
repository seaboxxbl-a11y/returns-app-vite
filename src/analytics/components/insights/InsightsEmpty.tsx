type Props = { onPickExample?: (q: string) => void };

export default function InsightsEmpty({ onPickExample }: Props) {
  return (
    <div className="ax-exec-card flex flex-col items-center gap-3 py-14 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
        Seaboxx Insights
      </p>
      <h2 className="text-xl font-semibold text-slate-100">Ask a business question</h2>
      <p className="max-w-lg text-sm text-slate-400">
        Insights converts your question into an AnalyticsQuery and runs it through
        the Universal Query Engine. No local calculations — V/R credit notes stay
        engine-owned.
      </p>
      {onPickExample ? (
        <button
          type="button"
          className="ax-exec-btn mt-2"
          onClick={() => onPickExample("Top 20 customers")}
        >
          Try: Top 20 customers
        </button>
      ) : null}
    </div>
  );
}
