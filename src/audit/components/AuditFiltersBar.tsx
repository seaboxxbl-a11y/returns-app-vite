import type { AuditFilters, AuditModule, AuditAction } from "../models/AuditTypes";
import { listAuditUsers } from "../services/auditService";

type Props = {
  filters: AuditFilters;
  onChange: (patch: Partial<AuditFilters>) => void;
};

const MODULES: AuditModule[] = [
  "payments",
  "deliveries",
  "returns",
  "creditControl",
  "accountant",
  "analytics",
  "reports",
  "exports",
  "search",
  "users",
  "authentication",
];

const ACTIONS: AuditAction[] = [
  "create",
  "update",
  "delete",
  "view",
  "export",
  "import",
  "login",
  "logout",
  "search",
  "assign",
  "approve",
  "reject",
  "print",
  "run",
];

export default function AuditFiltersBar({ filters, onChange }: Props) {
  const users = listAuditUsers();

  return (
    <div className="ax-audit-card space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="ax-audit-label">Period</span>
          <select
            className="ax-audit-input"
            value={filters.preset ?? "thisMonth"}
            onChange={(e) =>
              onChange({
                preset: e.target.value as AuditFilters["preset"],
              })
            }
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="thisWeek">This Week</option>
            <option value="thisMonth">This Month</option>
            <option value="custom">Custom</option>
            <option value="all">All time</option>
          </select>
        </div>
        <div>
          <span className="ax-audit-label">User</span>
          <select
            className="ax-audit-input"
            value={filters.user ?? ""}
            onChange={(e) => onChange({ user: e.target.value || null })}
          >
            <option value="">All users</option>
            {users.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="ax-audit-label">Module</span>
          <select
            className="ax-audit-input"
            value={filters.module ?? ""}
            onChange={(e) =>
              onChange({
                module: (e.target.value || null) as AuditModule | null,
              })
            }
          >
            <option value="">All modules</option>
            {MODULES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="ax-audit-label">Action</span>
          <select
            className="ax-audit-input"
            value={filters.action ?? ""}
            onChange={(e) =>
              onChange({
                action: (e.target.value || null) as AuditAction | null,
              })
            }
          >
            <option value="">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filters.preset === "custom" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className="ax-audit-label">From</span>
            <input
              type="date"
              className="ax-audit-input"
              value={filters.dateFrom ?? ""}
              onChange={(e) => onChange({ dateFrom: e.target.value || null })}
            />
          </div>
          <div>
            <span className="ax-audit-label">To</span>
            <input
              type="date"
              className="ax-audit-input"
              value={filters.dateTo ?? ""}
              onChange={(e) => onChange({ dateTo: e.target.value || null })}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
