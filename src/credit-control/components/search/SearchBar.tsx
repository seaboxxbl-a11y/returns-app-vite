/**
 * Search trigger button (Sprint 13).
 */

import { useState } from "react";
import GlobalSearchDialog from "./GlobalSearchDialog";

export default function SearchBar() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50"
        title="Search (Ctrl+K)"
      >
        <span aria-hidden>⌕</span>
        <span>Search</span>
        <kbd className="hidden rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] text-gray-500 sm:inline">
          Ctrl+K
        </kbd>
      </button>
      <GlobalSearchDialog
        forceOpen={open}
        onCloseExternal={() => setOpen(false)}
      />
    </>
  );
}
