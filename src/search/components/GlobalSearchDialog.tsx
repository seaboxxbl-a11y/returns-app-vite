import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { SearchResult } from "../models/SearchTypes";
import { useSearchHistory } from "../hooks/useSearchHistory";
import { useUniversalSearch } from "../hooks/useUniversalSearch";
import { pushSearchHistory } from "../services/historyService";
import CommandHints from "./CommandHints";
import SearchBar from "./SearchBar";
import SearchResultGroups from "./SearchResultGroups";
import SearchSuggestions from "./SearchSuggestions";
import "./search.css";

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function GlobalSearchDialog({ open, onClose }: Props) {
  const navigate = useNavigate();
  const search = useUniversalSearch();
  const history = useSearchHistory();

  useEffect(() => {
    if (!open) {
      search.setQuery("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const openResult = (result: SearchResult) => {
    pushSearchHistory(search.query || result.title, 1);
    history.refresh();
    onClose();
    if (result.href) {
      navigate(result.href);
    }
  };

  const submitActive = () => {
    if (search.activeResult) {
      openResult(search.activeResult);
      return;
    }
    void search.commitSearch().then((res) => {
      history.refresh();
      if (res?.flat[0]) openResult(res.flat[0]);
    });
  };

  const pinned = history.saved.filter((s) => s.pinned).map((s) => s.text);
  const favourites = history.saved
    .filter((s) => s.favourite && !s.pinned)
    .map((s) => s.text);
  const recent = history.history.map((h) => h.text).slice(0, 8);

  return (
    <div
      className="sx-search-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Universal search"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sx-search-panel">
        <SearchBar
          value={search.query}
          loading={search.loading}
          onChange={search.setQuery}
          onSubmit={submitActive}
          onArrowDown={() => search.moveActive(1)}
          onArrowUp={() => search.moveActive(-1)}
          onEscape={onClose}
        />

        <div className="sx-search-body">
          {!search.query.trim() ? (
            <>
              <SearchSuggestions
                recent={recent}
                favourites={favourites}
                pinned={pinned}
                onPick={(text) => {
                  search.setQuery(text);
                  void search.commitSearch(text).then(() => history.refresh());
                }}
              />
              <CommandHints
                onPick={(text) => {
                  search.setQuery(text);
                  void search.commitSearch(text).then((res) => {
                    history.refresh();
                    if (res?.flat[0]) openResult(res.flat[0]);
                  });
                }}
              />
            </>
          ) : search.response && search.response.flat.length ? (
            <SearchResultGroups
              groups={search.response.groups}
              flat={search.flat}
              activeIndex={search.activeIndex}
              onSelect={openResult}
              onHoverIndex={search.setActiveIndex}
            />
          ) : search.loading ? (
            <p className="px-3 py-6 text-sm text-slate-500">Searching…</p>
          ) : (
            <p className="px-3 py-6 text-sm text-slate-500">No results for “{search.query}”.</p>
          )}
        </div>

        <div className="sx-search-footer">
          <span>
            <span className="sx-search-kbd">↑↓</span> navigate{" "}
            <span className="sx-search-kbd">Enter</span> open{" "}
            <span className="sx-search-kbd">Esc</span> close
          </span>
          <span>
            {search.response
              ? `${search.response.flat.length} results · ${search.response.tookMs}ms · ${search.response.providerCount} providers`
              : "Universal Search"}
          </span>
        </div>
      </div>
    </div>
  );
}
