type Props = {
  recent: string[];
  favourites: string[];
  pinned: string[];
  onPick: (text: string) => void;
};

export default function SearchSuggestions({
  recent,
  favourites,
  pinned,
  onPick,
}: Props) {
  return (
    <div className="space-y-3 p-2">
      {pinned.length ? (
        <div>
          <div className="sx-search-group-label">Pinned</div>
          <div className="flex flex-wrap gap-2 px-1">
            {pinned.map((t) => (
              <button key={`p-${t}`} type="button" className="sx-search-chip" onClick={() => onPick(t)}>
                ★ {t}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {favourites.length ? (
        <div>
          <div className="sx-search-group-label">Favourites</div>
          <div className="flex flex-wrap gap-2 px-1">
            {favourites.map((t) => (
              <button key={`f-${t}`} type="button" className="sx-search-chip" onClick={() => onPick(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {recent.length ? (
        <div>
          <div className="sx-search-group-label">Recent</div>
          <div className="flex flex-wrap gap-2 px-1">
            {recent.map((t) => (
              <button key={`r-${t}`} type="button" className="sx-search-chip" onClick={() => onPick(t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {!pinned.length && !favourites.length && !recent.length ? (
        <p className="px-2 py-4 text-sm text-slate-500">
          Try commands like <strong className="text-slate-300">Sales Today</strong> or search
          invoices, customers, products…
        </p>
      ) : null}
    </div>
  );
}
