/**
 * Favourites + presets list (Sprint A7).
 */

import type { ComparisonFavourite } from "../../models/comparison/ComparisonFavourite";
import type { ComparisonPreset } from "../../models/comparison/ComparisonPreset";
import type { ComparisonRequest } from "../../models/comparison/ComparisonRequest";

type Props = {
  favourites: ComparisonFavourite[];
  presets: ComparisonPreset[];
  onLoad: (request: ComparisonRequest) => void;
  onDeleteFavourite: (id: string) => void;
  onTogglePin: (id: string) => void;
};

export default function FavouriteComparisonList({
  favourites,
  presets,
  onLoad,
  onDeleteFavourite,
  onTogglePin,
}: Props) {
  return (
    <div className="space-y-4">
      <div className="ax-exec-card space-y-2">
        <h3 className="text-sm font-semibold text-slate-100">Favourites</h3>
        {favourites.length === 0 ? (
          <p className="text-xs text-slate-500">No favourites yet.</p>
        ) : (
          <ul className="space-y-1.5">
            {favourites.map((f) => (
              <li
                key={f.id}
                className="flex items-center gap-1 rounded-lg border border-slate-700/60 bg-slate-950/40 px-2 py-1.5"
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate text-left text-sm text-slate-200 hover:text-cyan-300"
                  onClick={() => onLoad(f.request)}
                  title={f.name}
                >
                  {f.pinned ? "★ " : ""}
                  {f.name}
                </button>
                <button
                  type="button"
                  className="px-1 text-xs text-slate-500 hover:text-amber-300"
                  onClick={() => onTogglePin(f.id)}
                  title="Pin"
                >
                  ☆
                </button>
                <button
                  type="button"
                  className="px-1 text-xs text-slate-500 hover:text-rose-400"
                  onClick={() => onDeleteFavourite(f.id)}
                  title="Delete"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="ax-exec-card space-y-2">
        <h3 className="text-sm font-semibold text-slate-100">Presets</h3>
        <ul className="space-y-1.5">
          {presets.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="w-full rounded-lg border border-slate-700/60 bg-slate-950/40 px-2.5 py-2 text-left hover:border-cyan-500/40"
                onClick={() => onLoad(p.request)}
              >
                <p className="text-sm text-slate-100">{p.name}</p>
                <p className="text-[11px] text-slate-500">{p.description}</p>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
