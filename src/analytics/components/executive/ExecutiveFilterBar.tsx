/**
 * Executive filter bar — Phase 1: compact trigger opens AnalyticsFilterDrawer.
 * Desktop/mobile drawer; filter logic unchanged.
 */

import type {
  ExecutiveDashboardFilters,
  ExecutiveFilterOptions,
} from "../../services/executiveDashboardService";
import AnalyticsFilterChips from "../interactive/AnalyticsFilterChips";
import AnalyticsFilterDrawer from "../AnalyticsFilterDrawer";

type Props = {
  draft: ExecutiveDashboardFilters;
  applied: ExecutiveDashboardFilters;
  onChange: (next: ExecutiveDashboardFilters) => void;
  onApply: (next?: ExecutiveDashboardFilters) => void;
  onClear: () => void;
  options?: ExecutiveFilterOptions | null;
};

export default function ExecutiveFilterBar({
  draft,
  applied,
  onChange,
  onApply,
  onClear,
  options,
}: Props) {
  return (
    <div className="ax-filter-bar-wrap">
      <div className="ax-filter-bar-slot">
        <AnalyticsFilterDrawer
          draft={draft}
          onChange={onChange}
          onApply={(next) => onApply(next)}
          onClear={onClear}
          options={options}
        />
      </div>
      <AnalyticsFilterChips
        filters={applied}
        onChange={onChange}
        onApply={(next) => onApply(next)}
        onResetAll={onClear}
      />
    </div>
  );
}
