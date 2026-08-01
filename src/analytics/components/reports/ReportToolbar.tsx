type Props = {
  loading?: boolean;
  usingDemoData?: boolean;
  exportReady?: boolean;
  onRun: () => void;
  onSave: () => void;
  onReset: () => void;
};

export default function ReportToolbar({
  loading,
  usingDemoData,
  exportReady,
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
      {exportReady ? (
        <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-xs text-cyan-200">
          Export-ready
        </span>
      ) : null}
      <button type="button" className="ax-exec-btn-ghost" onClick={onReset} disabled={loading}>
        Reset
      </button>
      <button type="button" className="ax-exec-btn-ghost" onClick={onSave} disabled={loading}>
        Save report
      </button>
      <button type="button" className="ax-exec-btn" onClick={onRun} disabled={loading}>
        {loading ? "Running…" : "Run report"}
      </button>
    </div>
  );
}
