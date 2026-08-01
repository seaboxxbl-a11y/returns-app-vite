import type {
  NotificationFilters,
  NotificationSource,
  NotificationType,
} from "../models/NotificationTypes";
import {
  NOTIFICATION_SOURCE_LABELS,
  NOTIFICATION_TYPE_LABELS,
} from "../utils/labels";

type Props = {
  filters: NotificationFilters;
  onChange: (patch: Partial<NotificationFilters>) => void;
};

const SOURCES = Object.keys(NOTIFICATION_SOURCE_LABELS) as NotificationSource[];
const TYPES = Object.keys(NOTIFICATION_TYPE_LABELS) as NotificationType[];

export default function NotificationFiltersBar({ filters, onChange }: Props) {
  return (
    <div className="ntf-card space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div>
          <span className="ntf-label">Period</span>
          <select
            className="ntf-input"
            value={filters.preset ?? "thisMonth"}
            onChange={(e) =>
              onChange({
                preset: e.target.value as NotificationFilters["preset"],
              })
            }
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="thisWeek">This Week</option>
            <option value="thisMonth">This Month</option>
            <option value="all">All</option>
          </select>
        </div>
        <div>
          <span className="ntf-label">Module</span>
          <select
            className="ntf-input"
            value={filters.source ?? ""}
            onChange={(e) =>
              onChange({
                source: (e.target.value || null) as NotificationSource | null,
              })
            }
          >
            <option value="">All modules</option>
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {NOTIFICATION_SOURCE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="ntf-label">Type</span>
          <select
            className="ntf-input"
            value={filters.type ?? ""}
            onChange={(e) =>
              onChange({
                type: (e.target.value || null) as NotificationType | null,
              })
            }
          >
            <option value="">All types</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {NOTIFICATION_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="ntf-label">Search</span>
          <input
            className="ntf-input"
            placeholder="Search notifications…"
            value={filters.searchText ?? ""}
            onChange={(e) => onChange({ searchText: e.target.value })}
          />
        </div>
        <div>
          <span className="ntf-label">Customer</span>
          <input
            className="ntf-input"
            placeholder="Customer name or id…"
            value={filters.customer ?? ""}
            onChange={(e) => onChange({ customer: e.target.value || null })}
          />
        </div>
        <div>
          <span className="ntf-label">Invoice</span>
          <input
            className="ntf-input"
            placeholder="Invoice number…"
            value={filters.invoice ?? ""}
            onChange={(e) => onChange({ invoice: e.target.value || null })}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={filters.unreadOnly ? "ntf-btn" : "ntf-btn-ghost"}
          onClick={() => onChange({ unreadOnly: !filters.unreadOnly })}
        >
          Unread
        </button>
        <button
          type="button"
          className={filters.criticalOnly ? "ntf-btn" : "ntf-btn-ghost"}
          onClick={() => onChange({ criticalOnly: !filters.criticalOnly })}
        >
          Critical
        </button>
      </div>
    </div>
  );
}
