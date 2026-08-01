type Props = { onLoadTemplate?: () => void };

export default function EmptyReport({ onLoadTemplate }: Props) {
  return (
    <div className="ax-exec-card flex flex-col items-center gap-3 py-16 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
        Report Builder
      </p>
      <h2 className="text-xl font-semibold text-slate-100">No report yet</h2>
      <p className="max-w-md text-sm text-slate-400">
        Choose a template or configure metrics and groupings. All values come from
        runAnalyticsQuery() — V/R credit-note signing stays in the Query Engine.
      </p>
      {onLoadTemplate ? (
        <button type="button" className="ax-exec-btn mt-2" onClick={onLoadTemplate}>
          Load Monthly Sales template
        </button>
      ) : null}
    </div>
  );
}
