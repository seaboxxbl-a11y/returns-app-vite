import type { AuditEvent } from "../models/AuditTypes";
import { formatAuditTimestamp } from "../utils/dateRange";
import { AUDIT_ACTION_LABELS, AUDIT_MODULE_LABELS } from "../utils/labels";

type Props = {
  events: AuditEvent[];
  loading?: boolean;
  onSelectEntity?: (entityId: string, entity: string) => void;
};

export default function AuditEventTable({
  events,
  loading,
  onSelectEntity,
}: Props) {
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
              <td>{e.user}</td>
              <td>{AUDIT_MODULE_LABELS[e.module] ?? e.module}</td>
              <td>{AUDIT_ACTION_LABELS[e.action] ?? e.action}</td>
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
