/**
 * Global command palette open state + Ctrl+K (Sprint A11).
 */

import { useCallback, useEffect, useState } from "react";

type Options = {
  /** Disable shortcut (e.g. while typing in another modal). */
  enabled?: boolean;
};

export function useGlobalSearchShortcut(options: Options = {}) {
  const enabled = options.enabled !== false;
  const [open, setOpen] = useState(false);

  const openSearch = useCallback(() => setOpen(true), []);
  const closeSearch = useCallback(() => setOpen(false), []);
  const toggleSearch = useCallback(() => setOpen((v) => !v), []);

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const isK = e.key.toLowerCase() === "k";
      const mod = e.ctrlKey || e.metaKey;
      if (mod && isK) {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);

  return { open, setOpen, openSearch, closeSearch, toggleSearch };
}
