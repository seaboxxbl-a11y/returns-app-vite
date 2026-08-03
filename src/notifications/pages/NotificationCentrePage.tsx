/**
 * Notification Centre page — real platform events only (Phase 2).
 */

import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import NotificationFiltersBar from "../components/NotificationFiltersBar";
import NotificationList from "../components/NotificationList";
import NotificationPreferencesPanel from "../components/NotificationPreferencesPanel";
import NotificationToolbar from "../components/NotificationToolbar";
import "../components/notifications.css";
import { useNotifications } from "../hooks/useNotifications";
import { usePlatformPermissions } from "../../platform/PlatformPermissionsContext";
import { prefetchUserDisplayNames } from "../../platform/services/userDisplayName";

export default function NotificationCentrePage() {
  const nav = useNavigate();
  const ntf = useNotifications();
  const { can } = usePlatformPermissions();

  useEffect(() => {
    prefetchUserDisplayNames();
  }, []);

  return (
    <div className="ntf-shell">
      <div className="ntf-inner">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="sbx-platform-eyebrow">Seaboxx Platform</p>
            <h1 className="sbx-platform-title">Notification Centre</h1>
            <p className="sbx-platform-subtitle">
              Live alerts from Credit Control, Payments, Deliveries, Returns &
              Accountant.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {can("auditTrail") && (
              <button
                type="button"
                className="ntf-btn-ghost"
                onClick={() => nav("/audit")}
              >
                Audit
              </button>
            )}
            <button
              type="button"
              className="ntf-btn-ghost"
              onClick={() => nav("/search")}
            >
              Search
            </button>
            <NotificationToolbar
              items={ntf.items}
              unreadCount={ntf.unreadCount}
              onMarkAllRead={ntf.markAllRead}
              onReload={ntf.reload}
            />
          </div>
        </header>

        <NotificationFiltersBar
          filters={ntf.filters}
          onChange={ntf.updateFilters}
        />

        <p className="text-xs text-slate-500">
          {ntf.items.length} shown · {ntf.unreadCount} unread · live
        </p>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.85fr)]">
          <NotificationList
            items={ntf.items}
            loading={ntf.loading}
            onRead={ntf.markRead}
            onUnread={ntf.markUnread}
            onDismiss={ntf.dismiss}
            onArchive={ntf.archive}
            onSnooze={ntf.snooze}
            onOpen={(item) => {
              ntf.markRead(item.id);
              if (item.href) nav(item.href);
            }}
          />
          <div className="space-y-4">
            <NotificationPreferencesPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
