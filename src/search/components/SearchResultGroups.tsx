import type { SearchGroup, SearchResult } from "../models/SearchTypes";
import SearchResultItem from "./SearchResultItem";

type Props = {
  groups: SearchGroup[];
  flat: SearchResult[];
  activeIndex: number;
  onSelect: (result: SearchResult) => void;
  onHoverIndex: (index: number) => void;
};

export default function SearchResultGroups({
  groups,
  flat,
  activeIndex,
  onSelect,
  onHoverIndex,
}: Props) {
  let offset = 0;
  return (
    <div>
      {groups.map((group) => {
        const start = offset;
        offset += group.results.length;
        return (
          <div key={group.id}>
            <div className="sx-search-group-label">{group.label}</div>
            {group.results.map((result, i) => {
              const index = start + i;
              return (
                <SearchResultItem
                  key={result.id}
                  result={result}
                  active={index === activeIndex}
                  onSelect={onSelect}
                  onHover={() => onHoverIndex(index)}
                />
              );
            })}
          </div>
        );
      })}
      {!groups.length && flat.length === 0 ? null : null}
    </div>
  );
}
