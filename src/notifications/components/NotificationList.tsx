import type { AppNotification } from "../models/NotificationTypes";
import NotificationItem from "./NotificationItem";

type Props = {
  items: AppNotification[];
  loading?: boolean;
  onRead: (id: string) => void;
  onUnread?: (id: string) => void;
  onDismiss: (id: string) => void;
  onArchive: (id: string) => void;
  onSnooze: (id: string) => void;
  onOpen: (item: AppNotification) => void;
};

export default function NotificationList({
  items,
  loading,
  onRead,
  onUnread,
  onDismiss,
  onArchive,
  onSnooze,
  onOpen,
}: Props) {
  if (loading) {
    return <div className="ntf-card text-sm text-slate-400">Loading notifications…</div>;
  }
  if (!items.length) {
    return (
      <div className="ntf-card text-sm text-slate-400">
        No notifications yet. Live alerts appear when business modules publish platform events.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <NotificationItem
          key={item.id}
          item={item}
          onRead={() => onRead(item.id)}
          onUnread={onUnread ? () => onUnread(item.id) : undefined}
          onDismiss={() => onDismiss(item.id)}
          onArchive={() => onArchive(item.id)}
          onSnooze={() => onSnooze(item.id)}
          onOpen={() => onOpen(item)}
        />
      ))}
    </div>
  );
}
