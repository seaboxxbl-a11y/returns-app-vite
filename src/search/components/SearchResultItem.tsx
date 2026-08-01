import type { SearchResult } from "../models/SearchTypes";

type Props = {
  result: SearchResult;
  active?: boolean;
  onSelect: (result: SearchResult) => void;
  onHover?: () => void;
};

export default function SearchResultItem({
  result,
  active,
  onSelect,
  onHover,
}: Props) {
  return (
    <button
      type="button"
      className={`sx-search-item ${active ? "is-active" : ""}`}
      onClick={() => onSelect(result)}
      onMouseEnter={onHover}
    >
      <span className="sx-search-item-title">{result.title}</span>
      {result.subtitle ? (
        <span className="sx-search-item-sub">{result.subtitle}</span>
      ) : null}
    </button>
  );
}
