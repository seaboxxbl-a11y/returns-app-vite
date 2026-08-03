import type { AppNotification } from "../models/NotificationTypes";
import { formatNotificationTime } from "../utils/filters";
import {
  NOTIFICATION_SOURCE_LABELS,
  NOTIFICATION_TYPE_LABELS,
} from "../utils/labels";

type Props = {
  item: AppNotification;
  onRead: () => void;
  onUnread?: () => void;
  onDismiss: () => void;
  onArchive: () => void;
  onSnooze: () => void;
  onOpen?: () => void;
};

const badgeClass: Record<string, string> = {
  information: "info",
  success: "success",
  warning: "warning",
  critical: "critical",
  system: "system",
};

function metaStr(
  item: AppNotification,
  key: string
): string | null {
  const v = item.metadata?.[key];
  return typeof v === "string" && v.trim() ? v : null;
}

export default function NotificationItem({
  item,
  onRead,
  onUnread,
  onDismiss,
  onArchive,
  onSnooze,
  onOpen,
}: Props) {
  const customer = metaStr(item, "customer") || metaStr(item, "customerId");
  const invoice = metaStr(item, "invoice");
  const createdBy = metaStr(item, "createdBy");
  const moduleLabel =
    metaStr(item, "module") ||
    NOTIFICATION_SOURCE_LABELS[item.source] ||
    item.source;
  const openLabel = metaStr(item, "openLabel") || "Open";
  const level =
    metaStr(item, "level") ||
    NOTIFICATION_TYPE_LABELS[item.type] ||
    item.type;

  return (
    <div
      className={`ntf-item ${item.status === "unread" ? "is-unread" : ""} ${
        item.type === "critical" ? "is-critical" : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className={`ntf-badge ${badgeClass[item.type]}`}>
              {level}
            </span>
            <span className="text-[11px] text-slate-500">{moduleLabel}</span>
            <span className="text-[11px] text-slate-600">{item.status}</span>
          </div>
          <h3 className="text-sm font-semibold text-slate-100">{item.title}</h3>
          <p className="mt-0.5 text-xs text-slate-400">{item.body}</p>
          <div className="mt-1 space-y-0.5 text-[11px] text-slate-500">
            {customer ? <p>Customer: {customer}</p> : null}
            {invoice ? <p>Invoice: {invoice}</p> : null}
            {createdBy ? <p>Created by: {createdBy}</p> : null}
            <p>
              {formatNotificationTime(item.createdAt)}
              {item.snoozedUntil
                ? ` · snoozed until ${formatNotificationTime(item.snoozedUntil)}`
                : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {item.href ? (
            <button type="button" className="ntf-btn-ghost" onClick={onOpen}>
              {openLabel}
            </button>
          ) : null}
          {item.status === "unread" ? (
            <button type="button" className="ntf-btn-ghost" onClick={onRead}>
              Read
            </button>
          ) : onUnread ? (
            <button type="button" className="ntf-btn-ghost" onClick={onUnread}>
              Unread
            </button>
          ) : null}
          <button type="button" className="ntf-btn-ghost" onClick={onSnooze}>
            Snooze
          </button>
          <button type="button" className="ntf-btn-ghost" onClick={onDismiss}>
            Dismiss
          </button>
          <button type="button" className="ntf-btn-ghost" onClick={onArchive}>
            Archive
          </button>
        </div>
      </div>
    </div>
  );
}
