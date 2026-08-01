import type { InsightsHistoryEntry } from "../../models/insights/InsightsHistory";

type Props = {
  entries: InsightsHistoryEntry[];
  onSelect: (question: string) => void;
  onClear: () => void;
};

export default function InsightsHistory({ entries, onSelect, onClear }: Props) {
  return (
    <div className="ax-exec-card space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">History</h3>
        {entries.length ? (
          <button
            type="button"
            className="text-[10px] text-slate-500 hover:text-rose-300"
            onClick={onClear}
          >
            Clear
          </button>
        ) : null}
      </div>
      {entries.length === 0 ? (
        <p className="text-xs text-slate-500">No questions yet.</p>
      ) : (
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {entries.slice(0, 20).map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className="w-full rounded-md px-1.5 py-1.5 text-left text-xs text-slate-400 hover:bg-slate-900 hover:text-cyan-300"
                onClick={() => onSelect(e.question)}
                title={e.summaryText}
              >
                {e.question}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
