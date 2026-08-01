type Props = {
  value: string;
  loading?: boolean;
  onChange: (value: string) => void;
  onSubmit: () => void;
};

export default function InsightsInput({
  value,
  loading,
  onChange,
  onSubmit,
}: Props) {
  return (
    <div className="ax-exec-card space-y-2">
      <label className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">
        Ask Seaboxx Insights
      </label>
      <div className="ax-ins-input-wrap">
        <textarea
          className="ax-ins-input"
          rows={2}
          placeholder="e.g. Top whisky brands this year…"
          value={value}
          disabled={loading}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              onSubmit();
            }
          }}
        />
        <button
          type="button"
          className="ax-exec-btn self-stretch px-5"
          disabled={loading}
          onClick={onSubmit}
        >
          {loading ? "…" : "Ask"}
        </button>
      </div>
    </div>
  );
}
