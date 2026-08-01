/**
 * Universal Search & Command Centre page (Sprint A11).
 */

import { useNavigate } from "react-router-dom";
import GlobalSearchDialog from "../components/GlobalSearchDialog";
import SearchTriggerButton from "../components/SearchTriggerButton";
import "../components/search.css";
import { useGlobalSearchShortcut } from "../hooks/useGlobalSearchShortcut";
import { useSearchHistory } from "../hooks/useSearchHistory";
import { SEARCH_COMMANDS } from "../services/commands";
import { listSearchProviders } from "../services/searchService";

export default function SearchCentrePage() {
  const nav = useNavigate();
  const shortcut = useGlobalSearchShortcut({ enabled: false });
  const history = useSearchHistory();
  const providers = listSearchProviders();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
              Seaboxx Platform
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              Universal Search
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Global command centre — providers combine into one result stream. Press Ctrl+K anywhere.
            </p>
          </div>
          <SearchTriggerButton
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 hover:border-cyan-500/40"
            onOpen={shortcut.openSearch}
          />
        </header>

        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <h2 className="text-sm font-semibold text-slate-100">Command mode</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {SEARCH_COMMANDS.map((c) => (
              <button
                key={c.id}
                type="button"
                className="sx-search-chip"
                onClick={() => nav(c.href)}
                title={c.description}
              >
                {c.label}
              </button>
            ))}
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent searches</h2>
              <button
                type="button"
                className="text-xs text-slate-500 hover:text-rose-300"
                onClick={history.clearHistory}
              >
                Clear
              </button>
            </div>
            <ul className="space-y-1 text-sm text-slate-300">
              {history.history.length === 0 ? (
                <li className="text-slate-500">No history yet.</li>
              ) : (
                history.history.slice(0, 12).map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      className="hover:text-cyan-300"
                      onClick={() => {
                        shortcut.openSearch();
                      }}
                    >
                      {h.text}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="mb-2 text-sm font-semibold">Favourites & pinned</h2>
            <ul className="space-y-2 text-sm text-slate-300">
              {history.saved.length === 0 ? (
                <li className="text-slate-500">Save searches from the palette.</li>
              ) : (
                history.saved.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <span>
                      {s.pinned ? "★ " : ""}
                      {s.text}
                    </span>
                    <span className="flex gap-2 text-[10px] text-slate-500">
                      <button type="button" onClick={() => history.togglePin(s.id)}>
                        Pin
                      </button>
                      <button type="button" onClick={() => history.removeSaved(s.id)}>
                        Delete
                      </button>
                    </span>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>

        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <h2 className="text-sm font-semibold">Registered providers</h2>
          <p className="mt-1 text-xs text-slate-500">
            Modules register providers; they never call each other. Future AI plugs into SearchService.
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {providers.map((p) => (
              <li
                key={p.id}
                className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-sm"
              >
                <p className="font-medium text-slate-100">{p.label}</p>
                <p className="text-[11px] text-slate-500">
                  {p.module} · {p.id}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <GlobalSearchDialog open={shortcut.open} onClose={shortcut.closeSearch} />
    </div>
  );
}
