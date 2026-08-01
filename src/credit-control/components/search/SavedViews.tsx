/**
 * Saved views panel (Sprint 13).
 */

import { useState } from "react";
import type { useSavedViews } from "../../hooks/useSavedViews";
import type { SavedViewFilters } from "../../services/savedViewsService";

type SavedViewsApi = ReturnType<typeof useSavedViews>;

export default function SavedViews({
  api,
  currentFilters,
  onApply,
}: {
  api: SavedViewsApi;
  currentFilters: SavedViewFilters;
  onApply: (filters: SavedViewFilters, viewName?: string) => void;
}) {
  const [name, setName] = useState("");
  const [asDefault, setAsDefault] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = async () => {
    setMsg(null);
    try {
      await api.save({
        name,
        filters: currentFilters,
        isDefault: asDefault,
        dashboardEntry: "/credit-control",
      });
      setName("");
      setAsDefault(false);
      setMsg("View saved.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Save failed.");
    }
  };

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-semibold text-gray-900">Saved Views</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="View name"
          className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm outline-none ring-blue-500 focus:ring-2"
        />
        <label className="flex items-center gap-1 text-xs text-gray-600">
          <input
            type="checkbox"
            checked={asDefault}
            onChange={(e) => setAsDefault(e.target.checked)}
          />
          Default
        </label>
        <button
          type="button"
          onClick={() => void handleSave()}
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
        >
          Save current filters
        </button>
      </div>
      {msg && <p className="mt-2 text-xs text-gray-600">{msg}</p>}
      {api.error && <p className="mt-2 text-xs text-red-600">{api.error}</p>}

      <ul className="mt-3 space-y-1">
        {api.views.length === 0 && (
          <li className="text-xs text-gray-400">No saved views yet.</li>
        )}
        {api.views.map((v) => (
          <li
            key={v.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm"
          >
            <button
              type="button"
              className="font-medium text-blue-700 hover:underline"
              onClick={() => onApply(v.filters, v.name)}
            >
              {v.name}
              {v.isDefault ? " ★" : ""}
            </button>
            <span className="flex gap-2">
              {!v.isDefault && (
                <button
                  type="button"
                  className="text-xs text-gray-600 hover:text-gray-900"
                  onClick={() => void api.makeDefault(v.id)}
                >
                  Set default
                </button>
              )}
              <button
                type="button"
                className="text-xs text-red-600 hover:text-red-800"
                onClick={() => {
                  if (window.confirm(`Delete view “${v.name}”?`)) {
                    void api.remove(v.id);
                  }
                }}
              >
                Delete
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
