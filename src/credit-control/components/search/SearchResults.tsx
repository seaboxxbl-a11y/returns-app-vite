/**
 * Search result groups (Sprint 13/14) — highlight matches, a11y.
 */

import { highlightMatch } from "../ui/CcUi";
import type {
  GroupedSearchResults,
  SearchResult,
} from "../../services/globalSearchService";

type SearchResultsProps = {
  results: GroupedSearchResults;
  selectedIndex: number;
  onSelectIndex: (i: number) => void;
  onOpen: (r: SearchResult) => void;
  query: string;
};

function Group({
  title,
  items,
  flatOffset,
  selectedIndex,
  onSelectIndex,
  onOpen,
  query,
}: {
  title: string;
  items: SearchResult[];
  flatOffset: number;
  selectedIndex: number;
  onSelectIndex: (i: number) => void;
  onOpen: (r: SearchResult) => void;
  query: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className="mb-3" role="group" aria-label={title}>
      <p className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
        {title}
      </p>
      <ul role="listbox">
        {items.map((r, i) => {
          const flatI = flatOffset + i;
          const active = flatI === selectedIndex;
          return (
            <li key={r.id} role="option" aria-selected={active}>
              <button
                type="button"
                className={`flex w-full flex-col px-3 py-2 text-left text-sm transition ${
                  active
                    ? "bg-blue-50 text-blue-900 ring-1 ring-inset ring-blue-200"
                    : "hover:bg-gray-50"
                }`}
                onMouseEnter={() => onSelectIndex(flatI)}
                onClick={() => onOpen(r)}
              >
                <span className="font-medium">
                  {highlightMatch(r.title, query)}
                </span>
                <span className="text-xs text-gray-500">
                  {highlightMatch(r.subtitle, query)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function SearchResults({
  results,
  selectedIndex,
  onSelectIndex,
  onOpen,
  query,
}: SearchResultsProps) {
  if (!query.trim()) {
    return (
      <p className="px-3 py-6 text-center text-sm text-gray-500">
        Type to search customers, invoices, promises, notes…
      </p>
    );
  }

  if (results.flat.length === 0) {
    return (
      <div className="px-3 py-8 text-center">
        <p className="text-base font-semibold text-gray-900">No search results</p>
        <p className="mt-1 text-sm text-gray-500">
          Nothing matched “{query}”. Try a client code, invoice number, or name.
        </p>
      </div>
    );
  }

  let offset = 0;
  const groups: Array<{ title: string; items: SearchResult[] }> = [
    { title: "Customers", items: results.customers },
    { title: "Invoices", items: results.invoices },
    { title: "Promises", items: results.promises },
    { title: "Pending Customers", items: results.pending },
    { title: "Collection Notes", items: results.notes },
    { title: "Reminders", items: results.reminders },
  ];

  return (
    <div className="max-h-[50vh] overflow-y-auto py-2 cc-fade-in">
      {groups.map((g) => {
        const node = (
          <Group
            key={g.title}
            title={g.title}
            items={g.items}
            flatOffset={offset}
            selectedIndex={selectedIndex}
            onSelectIndex={onSelectIndex}
            onOpen={onOpen}
            query={query}
          />
        );
        offset += g.items.length;
        return node;
      })}
    </div>
  );
}
