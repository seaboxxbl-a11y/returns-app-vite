import type { CustomerNotificationRow } from "../models/Customer360Types";
import { formatDate } from "../utils/format";

type Props = { notifications: CustomerNotificationRow[] };

export default function CustomerNotificationsPanel({ notifications }: Props) {
  const unread = notifications.filter((n) => n.status === "unread");
  const critical = notifications.filter((n) => n.critical);

  return (
    <div className="c360-card space-y-3">
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-cyan-200">
          {unread.length} unread
        </span>
        <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-rose-200">
          {critical.length} critical
        </span>
      </div>
      <h3 className="text-sm font-semibold text-slate-100">Notifications</h3>
      <ul className="space-y-2">
        {notifications.map((n) => (
          <li
            key={n.id}
            className={`rounded-lg border px-3 py-2 ${
              n.critical
                ? "border-rose-500/40 bg-rose-950/20"
                : "border-slate-700/50 bg-slate-950/30"
            }`}
          >
            <p className="text-sm text-slate-100">{n.title}</p>
            <p className="text-xs text-slate-400">{n.body}</p>
            <p className="mt-1 text-[11px] text-slate-500">
              {n.type} · {n.status} · {formatDate(n.createdAt)}
            </p>
          </li>
        ))}
        {!notifications.length ? (
          <li className="text-sm text-slate-500">No related notifications.</li>
        ) : null}
      </ul>
    </div>
  );
}
