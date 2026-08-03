import type { AppNotification } from "../models/NotificationTypes";
import { ExportType, exportNotifications } from "../services/notificationExport";

type Props = {
  items: AppNotification[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onReload: () => void;
};

export default function NotificationToolbar({
  unreadCount,
  onMarkAllRead,
  items,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-xs text-cyan-200">
        {unreadCount} unread
      </span>
      <button type="button" className="ntf-btn-ghost" onClick={onMarkAllRead}>
        Mark all read
      </button>
      <button
        type="button"
        className="ntf-btn-ghost"
        disabled={!items.length}
        onClick={() => void exportNotifications(items, ExportType.PDF)}
      >
        PDF
      </button>
      <button
        type="button"
        className="ntf-btn-ghost"
        disabled={!items.length}
        onClick={() => void exportNotifications(items, ExportType.EXCEL)}
      >
        Excel
      </button>
      <button
        type="button"
        className="ntf-btn-ghost"
        disabled={!items.length}
        onClick={() => void exportNotifications(items, ExportType.CSV)}
      >
        CSV
      </button>
      <button
        type="button"
        className="ntf-btn-ghost"
        disabled={!items.length}
        onClick={() => void exportNotifications(items, ExportType.PRINT)}
      >
        Print
      </button>
    </div>
  );
}
