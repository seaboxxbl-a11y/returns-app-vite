import { SEARCH_COMMANDS } from "../services/commands";

type Props = {
  onPick: (text: string) => void;
};

export default function CommandHints({ onPick }: Props) {
  return (
    <div className="px-2 pb-2">
      <div className="sx-search-group-label">Commands</div>
      <div className="flex flex-wrap gap-2 px-1">
        {SEARCH_COMMANDS.slice(0, 8).map((c) => (
          <button
            key={c.id}
            type="button"
            className="sx-search-chip"
            onClick={() => onPick(c.label)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}
