/**
 * Mount-anywhere host for Ctrl+K Universal Search (Sprint A11).
 */

import GlobalSearchDialog from "./GlobalSearchDialog";
import { useGlobalSearchShortcut } from "../hooks/useGlobalSearchShortcut";

export default function GlobalSearchHost() {
  const { open, closeSearch } = useGlobalSearchShortcut();
  return <GlobalSearchDialog open={open} onClose={closeSearch} />;
}
