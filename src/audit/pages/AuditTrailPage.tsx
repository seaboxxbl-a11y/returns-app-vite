/**
 * Universal Audit Trail page (Sprint A12).
 */

import { useNavigate } from "react-router-dom";
import AuditEventTable from "../components/AuditEventTable";
import AuditFiltersBar from "../components/AuditFiltersBar";
import AuditSearchBar from "../components/AuditSearchBar";
import AuditTimelinePanel from "../components/AuditTimelinePanel";
import AuditToolbar from "../components/AuditToolbar";
import "../components/audit.css";
import { useAuditTrail } from "../hooks/useAuditTrail";
import { resetAuditDemoData } from "../services/auditService";

export default function AuditTrailPage() {
  const nav = useNavigate();
  const audit = useAuditTrail();

  return (
    <div className="ax-audit">
      <div className="ax-audit-inner">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
              Seaboxx Platform
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-50">
              Audit Trail
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Activity timeline across Payments, Deliveries, Returns, Credit Control, Analytics & more.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="ax-audit-btn-ghost"
              onClick={() => nav("/search")}
            >
              Search
            </button>
            <button
              type="button"
              className="ax-audit-btn-ghost"
              onClick={() => nav("/analytics")}
            >
              Analytics
            </button>
            <AuditToolbar
              events={audit.events}
              onResetDemo={() => {
                resetAuditDemoData();
                audit.reload();
              }}
            />
          </div>
        </header>

        <AuditSearchBar
          value={audit.filters.searchText ?? ""}
          onChange={(searchText) => audit.updateFilters({ searchText })}
        />
        <AuditFiltersBar
          filters={audit.filters}
          onChange={audit.updateFilters}
        />

        <p className="text-xs text-slate-500">
          {audit.total} events · {audit.tookMs}ms · realtime subscribers supported
        </p>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.9fr)]">
          <AuditEventTable events={audit.events} loading={audit.loading} />
          <AuditTimelinePanel
            filters={{ ...audit.filters, preset: "all", searchText: null }}
          />
        </div>
      </div>
    </div>
  );
}
