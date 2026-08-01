import { useState } from "react";
import type { AppNotification } from "../models/NotificationTypes";
import { ExportType, exportNotifications } from "../services/notificationExport";
import { resetNotificationDemo } from "../services/notificationService";

type Props = {
  items: AppNotification[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onReload: () => void;
};

export default function NotificationToolbar({
  items,
  unreadCount,
  onMarkAllRead,
  onReload,
}: Props) {
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (type: (typeof ExportType)[keyof typeof ExportType]) => {
    setBusy(type);
    try {
      await exportNotifications(items, type);
    } finally {
      setBusy(null);
    }
  };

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
        disabled={Boolean(busy) || !items.length}
        onClick={() => void run(ExportType.PDF)}
      >
        PDF
      </button>
      <button
        type="button"
        className="ntf-btn-ghost"
        disabled={Boolean(busy) || !items.length}
        onClick={() => void run(ExportType.EXCEL)}
      >
        Excel
      </button>
      <button
        type="button"
        className="ntf-btn-ghost"
        disabled={Boolean(busy) || !items.length}
        onClick={() => void run(ExportType.CSV)}
      >
        CSV
      </button>
      <button
        type="button"
        className="ntf-btn-ghost"
        disabled={Boolean(busy) || !items.length}
        onClick={() => void run(ExportType.PRINT)}
      >
        Print
      </button>
      <button
        type="button"
        className="ntf-btn"
        onClick={() => {
          resetNotificationDemo();
          onReload();
        }}
      >
        Reset demo
      </button>
    </div>
  );
}
