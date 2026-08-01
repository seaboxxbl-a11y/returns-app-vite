type Props = {
  loading?: boolean;
  usingDemoData?: boolean;
  exportReady?: boolean;
  onReset: () => void;
  onAsk: () => void;
};

export default function InsightsToolbar({
  loading,
  usingDemoData,
  exportReady,
  onReset,
  onAsk,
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
        Clear
      </button>
      <button type="button" className="ax-exec-btn" onClick={onAsk} disabled={loading}>
        {loading ? "Running…" : "Ask Insights"}
      </button>
    </div>
  );
}
