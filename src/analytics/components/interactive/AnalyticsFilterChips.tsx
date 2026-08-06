/**
 * Active filter chips — one-click remove + reset all.
 */

import type { ExecutiveDashboardFilters } from "../../services/executiveDashboardService";
import { buildFilterChips } from "../../utils/analyticsFilterChips";

type Props = {
  filters: ExecutiveDashboardFilters;
  onChange: (next: ExecutiveDashboardFilters) => void;
  onApply: (next: ExecutiveDashboardFilters) => void;
  onResetAll: () => void;
  className?: string;
};

export default function AnalyticsFilterChips({
  filters,
  onChange,
  onApply,
  onResetAll,
  className = "",
}: Props) {
  const chips = buildFilterChips(filters);
  if (!chips.length) return null;

  return (
    <div
      className={`ax-filter-chips ${className}`.trim()}
      role="region"
      aria-label="Active filters"
    >
      <span className="ax-filter-chips-label">Active:</span>
      <ul className="ax-filter-chips-list">
        {chips.map((chip) => (
          <li key={chip.id}>
            <button
              type="button"
              className="ax-filter-chip"
              aria-label={`Remove filter ${chip.label}`}
              onClick={() => {
                const next = chip.remove(filters);
                onChange(next);
                onApply(next);
              }}
            >
              {chip.label}
              <span aria-hidden>×</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="ax-filter-chips-reset"
        onClick={onResetAll}
      >
        Reset all
      </button>
    </div>
  );
}
