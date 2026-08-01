/**
 * Notification Centre page (Sprint A13 / C1 live).
 */

import { useNavigate } from "react-router-dom";
import NotificationFiltersBar from "../components/NotificationFiltersBar";
import NotificationList from "../components/NotificationList";
import NotificationPreferencesPanel from "../components/NotificationPreferencesPanel";
import NotificationToolbar from "../components/NotificationToolbar";
import WorkflowRulesPanel from "../components/WorkflowRulesPanel";
import "../components/notifications.css";
import { useNotifications } from "../hooks/useNotifications";

export default function NotificationCentrePage() {
  const nav = useNavigate();
  const ntf = useNotifications();

  return (
    <div className="ntf-shell">
      <div className="ntf-inner">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="sbx-platform-eyebrow">
              Seaboxx Platform
            </p>
            <h1 className="sbx-platform-title">
              Notification Centre
            </h1>
            <p className="sbx-platform-subtitle">
              Live alerts from Credit Control, Payments, Deliveries, Returns & Accountant.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="ntf-btn-ghost" onClick={() => nav("/audit")}>
              Audit
            </button>
            <button type="button" className="ntf-btn-ghost" onClick={() => nav("/search")}>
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
          {ntf.items.length} shown · {ntf.unreadCount} unread · {ntf.tookMs}ms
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
            <WorkflowRulesPanel />
            <NotificationPreferencesPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
