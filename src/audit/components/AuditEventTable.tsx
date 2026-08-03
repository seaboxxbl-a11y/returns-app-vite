import { useEffect, useState } from "react";
import type { AuditEvent } from "../models/AuditTypes";
import { formatAuditTimestamp } from "../utils/dateRange";
import { AUDIT_ACTION_LABELS, AUDIT_MODULE_LABELS } from "../utils/labels";
import {
  prefetchUserDisplayNames,
  resolveUserDisplayName,
  resolveUserDisplayNameSync,
} from "../../platform/services/userDisplayName";

type Props = {
  events: AuditEvent[];
  loading?: boolean;
  onSelectEntity?: (entityId: string, entity: string) => void;
};

function actionLabel(e: AuditEvent): string {
  const labeled = e.metadata?.actionLabel;
  if (typeof labeled === "string" && labeled.trim()) return labeled;
  if (e.summary && /Customer Note|Promise|Payment|Return|Delivery|Import|Export|Reminder|Pickup|Shipment/i.test(e.summary)) {
    return e.summary;
  }
  return AUDIT_ACTION_LABELS[e.action] ?? e.action;
}

function UserCell({ user }: { user: string }) {
  const [name, setName] = useState(() => resolveUserDisplayNameSync(user));
  useEffect(() => {
    let alive = true;
    void resolveUserDisplayName(user).then((n) => {
      if (alive) setName(n);
    });
    return () => {
      alive = false;
    };
  }, [user]);
  return <td>{name}</td>;
}

export default function AuditEventTable({
  events,
  loading,
  onSelectEntity,
}: Props) {
  useEffect(() => {
    prefetchUserDisplayNames();
  }, []);

  if (loading) {
    return <div className="ax-audit-card text-sm text-slate-400">Loading audit events…</div>;
  }

  if (!events.length) {
    return (
      <div className="ax-audit-card text-sm text-slate-400">
        No activity matches the current filters.
      </div>
    );
  }

  return (
    <div className="ax-audit-card overflow-x-auto">
      <table className="ax-audit-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>User</th>
            <th>Module</th>
            <th>Action</th>
            <th>Entity</th>
            <th>Summary</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id}>
              <td className="whitespace-nowrap text-slate-400">
                {formatAuditTimestamp(e.timestamp)}
              </td>
              <UserCell user={e.user} />
              <td>{AUDIT_MODULE_LABELS[e.module] ?? e.module}</td>
              <td>{actionLabel(e)}</td>
              <td>
                <button
                  type="button"
                  className="text-cyan-300 hover:underline"
                  onClick={() => onSelectEntity?.(e.entityId, e.entity)}
                >
                  {e.entityLabel || e.entityId}
                </button>
                <div className="text-[10px] text-slate-500">
                  {e.entity} · {e.entityId}
                  {typeof e.metadata?.invoice === "string" && e.metadata.invoice
                    ? ` · Invoice ${e.metadata.invoice}`
                    : ""}
                </div>
              </td>
              <td>{e.summary ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
