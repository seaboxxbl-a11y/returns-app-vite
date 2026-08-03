import { useState } from "react";
import type { AuditEvent } from "../models/AuditTypes";
import { ExportType, exportAuditEvents } from "../services/auditExport";

type Props = {
  events: AuditEvent[];
};

export default function AuditToolbar({ events }: Props) {
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (type: (typeof ExportType)[keyof typeof ExportType]) => {
    setBusy(type);
    try {
      await exportAuditEvents(events, type);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="ax-audit-btn-ghost"
        disabled={Boolean(busy) || !events.length}
        onClick={() => void run(ExportType.PDF)}
      >
        {busy === "pdf" ? "…" : "PDF"}
      </button>
      <button
        type="button"
        className="ax-audit-btn-ghost"
        disabled={Boolean(busy) || !events.length}
        onClick={() => void run(ExportType.EXCEL)}
      >
        {busy === "excel" ? "…" : "Excel"}
      </button>
      <button
        type="button"
        className="ax-audit-btn-ghost"
        disabled={Boolean(busy) || !events.length}
        onClick={() => void run(ExportType.CSV)}
      >
        {busy === "csv" ? "…" : "CSV"}
      </button>
      <button
        type="button"
        className="ax-audit-btn-ghost"
        disabled={Boolean(busy) || !events.length}
        onClick={() => void run(ExportType.PRINT)}
      >
        {busy === "print" ? "…" : "Print"}
      </button>
    </div>
  );
}
