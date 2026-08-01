/**
 * Global search dialog — Ctrl+K (Sprint 13).
 * Sprint 14: dialog animation, recent searches (localStorage), focus a11y.
 */

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFavouriteCustomers } from "../../hooks/useFavouriteCustomers";
import { useGlobalSearch } from "../../hooks/useGlobalSearch";
import { useRecentCustomers } from "../../hooks/useRecentCustomers";
import FavouriteCustomers from "./FavouriteCustomers";
import RecentCustomers from "./RecentCustomers";
import SearchResults from "./SearchResults";

const RECENT_SEARCHES_KEY = "cc_recent_searches_v1";
const MAX_RECENT_SEARCHES = 8;

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === "string").slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function pushRecentSearch(q: string) {
  const term = q.trim();
  if (!term) return;
  const next = [term, ...loadRecentSearches().filter((x) => x.toLowerCase() !== term.toLowerCase())].slice(
    0,
    MAX_RECENT_SEARCHES
  );
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    /* ignore quota */
  }
}

type GlobalSearchDialogProps = {
  forceOpen?: boolean;
  onCloseExternal?: () => void;
};

export default function GlobalSearchDialog({
  forceOpen,
  onCloseExternal,
}: GlobalSearchDialogProps = {}) {
  const search = useGlobalSearch();
  const { recent } = useRecentCustomers();
  const favourites = useFavouriteCustomers();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const isOpen = forceOpen || search.open;

  useEffect(() => {
    if (forceOpen) search.openSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceOpen]);

  useEffect(() => {
    if (isOpen) {
      setRecentSearches(loadRecentSearches());
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  const close = () => {
    search.closeSearch();
    onCloseExternal?.();
  };

  const openResult = (href: string) => {
    pushRecentSearch(search.query);
    setRecentSearches(loadRecentSearches());
    close();
    navigate(href);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/40 p-4 pt-[12vh]"
      onClick={close}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          search.moveSelection(1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          search.moveSelection(-1);
        } else if (e.key === "Enter") {
          e.preventDefault();
          if (search.selected) openResult(search.selected.href);
        }
      }}
    >
      <div
        className="cc-dialog-enter w-full max-w-xl overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-gray-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Global search"
      >
        <div className="border-b border-gray-100 p-3">
          <input
            ref={inputRef}
            value={search.query}
            onChange={(e) => search.setQuery(e.target.value)}
            placeholder="Search customers, invoices, promises, notes… (Ctrl+K)"
            aria-label="Search Credit Control"
            className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none ring-blue-500 focus:ring-2"
          />
          <p className="mt-1 text-[11px] text-gray-400">
            Esc close · ↑↓ navigate · Enter open
          </p>
        </div>

        {search.loadingIndex && (
          <p className="px-3 py-2 text-xs text-gray-500" role="status">
            Building search index…
          </p>
        )}
        {search.indexError && (
          <p className="px-3 py-2 text-xs text-red-600" role="alert">
            Unable to build search index. Try again later.
          </p>
        )}

        {!search.query.trim() && (
          <div className="border-b border-gray-50 py-2">
            {recentSearches.length > 0 && (
              <div className="px-3 pb-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
                  Recent searches
                </p>
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {recentSearches.map((term) => (
                    <li key={term}>
                      <button
                        type="button"
                        className="rounded-md bg-gray-100 px-2 py-1 text-xs text-gray-700 hover:bg-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                        onClick={() => search.setQuery(term)}
                      >
                        {term}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <FavouriteCustomers
              codes={favourites.favouriteList}
              onToggle={(c) => void favourites.toggle(c)}
              onPick={close}
            />
            <RecentCustomers recent={recent} onPick={close} />
          </div>
        )}

        <SearchResults
          results={search.results}
          selectedIndex={search.selectedIndex}
          onSelectIndex={search.setSelectedIndex}
          onOpen={(r) => openResult(r.href)}
          query={search.query}
        />
      </div>
    </div>
  );
}
