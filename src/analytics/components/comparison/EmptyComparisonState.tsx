/**
 * Empty state when no comparison has run (Sprint A7).
 */

type Props = {
  onLoadPreset?: () => void;
};

export default function EmptyComparisonState({ onLoadPreset }: Props) {
  return (
    <div className="ax-exec-card flex flex-col items-center justify-center gap-3 py-16 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
        Comparison Studio
      </p>
      <h2 className="text-xl font-semibold text-slate-100">Build any comparison</h2>
      <p className="max-w-md text-sm text-slate-400">
        Pick periods, metrics, and one or more dimensions. Results come from the
        Universal Query Engine — this studio never calculates business metrics.
      </p>
      {onLoadPreset ? (
        <button type="button" className="ax-exec-btn mt-2" onClick={onLoadPreset}>
          Load a preset
        </button>
      ) : null}
    </div>
  );
}
