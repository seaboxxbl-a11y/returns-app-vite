/**
 * Comparison toolbar (Sprint A7).
 */

type Props = {
  loading?: boolean;
  usingDemoData?: boolean;
  onRun: () => void;
  onSave: () => void;
  onReset: () => void;
};

export default function ComparisonToolbar({
  loading,
  usingDemoData,
  onRun,
  onSave,
  onReset,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {usingDemoData ? (
        <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-200">
          Demo data
        </span>
      ) : null}
      <button
        type="button"
        className="ax-exec-btn-ghost"
        onClick={onReset}
        disabled={loading}
      >
        Reset
      </button>
      <button
        type="button"
        className="ax-exec-btn-ghost"
        onClick={onSave}
        disabled={loading}
      >
        Save favourite
      </button>
      <button
        type="button"
        className="ax-exec-btn"
        onClick={onRun}
        disabled={loading}
      >
        {loading ? "Running…" : "Run comparison"}
      </button>
    </div>
  );
}
