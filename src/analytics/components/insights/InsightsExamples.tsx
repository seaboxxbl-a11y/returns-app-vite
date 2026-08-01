import type { Suggestion } from "../../models/insights/Suggestion";

type Props = {
  examples: Suggestion[];
  onSelect: (question: string) => void;
};

export default function InsightsExamples({ examples, onSelect }: Props) {
  return (
    <div className="ax-exec-card space-y-2">
      <h3 className="text-sm font-semibold text-slate-100">Examples</h3>
      <div className="flex flex-wrap gap-2">
        {examples.map((ex) => (
          <button
            key={ex.id}
            type="button"
            className="ax-ins-chip"
            onClick={() => onSelect(ex.question)}
          >
            {ex.label}
          </button>
        ))}
      </div>
    </div>
  );
}
