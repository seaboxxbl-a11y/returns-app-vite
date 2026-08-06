/**
 * Saved dashboard view presets — localStorage layouts.
 */

import { useEffect, useState } from "react";
import {
  getActiveSavedView,
  SAVED_VIEW_PRESETS,
  savePersonalLayout,
  setActiveSavedView,
  type SavedViewId,
} from "../../utils/analyticsSavedViews";

type Props = {
  /** Section view tags currently visible on page */
  visibleSections?: string[];
  className?: string;
};

export default function AnalyticsSavedViewsBar({
  visibleSections = [],
  className = "",
}: Props) {
  const [active, setActive] = useState<SavedViewId>(() => getActiveSavedView());

  useEffect(() => {
    document
      .querySelector("[data-analytics-workspace]")
      ?.setAttribute("data-saved-view", active);
  }, [active]);

  const select = (id: SavedViewId) => {
    setActiveSavedView(id);
    setActive(id);
  };

  const savePersonal = () => {
    savePersonalLayout(visibleSections);
    setActive("personal");
  };

  return (
    <div
      className={`ax-saved-views ${className}`.trim()}
      role="toolbar"
      aria-label="Saved dashboard views"
    >
      {SAVED_VIEW_PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          className={`ax-saved-view-btn${
            active === preset.id ? " ax-saved-view-btn--active" : ""
          }`}
          title={preset.description}
          aria-pressed={active === preset.id}
          onClick={() => {
            if (preset.id === "personal") savePersonal();
            else select(preset.id);
          }}
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
}
