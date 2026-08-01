import type { Suggestion } from "../../models/insights/Suggestion";

type Props = {
  suggestions: Suggestion[];
  onSelect: (question: string) => void;
};

export default function InsightsSuggestions({ suggestions, onSelect }: Props) {
  if (!suggestions.length) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs uppercase tracking-wide text-slate-500">Suggestions</p>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s.id}
            type="button"
            className="ax-ins-chip"
            onClick={() => onSelect(s.question)}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
