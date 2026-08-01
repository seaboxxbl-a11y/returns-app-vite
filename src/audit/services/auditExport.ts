/**
 * Audit → Universal Export Engine adapter (Sprint A12).
 * Packages prepared audit rows only — no recalculation.
 */

import {
  ExportType,
  prepareExport,
  type ExportRequest,
  type ExportResult,
  type ExportType as ExportTypeValue,
} from "../../export";
import type { AuditEvent } from "../models/AuditTypes";
import { formatAuditTimestamp } from "../utils/dateRange";
import { AUDIT_ACTION_LABELS, AUDIT_MODULE_LABELS } from "../utils/labels";

export function buildAuditExportRequest(
  events: AuditEvent[],
  type: ExportTypeValue,
  title = "Audit Trail"
): ExportRequest {
  return {
    type,
    meta: {
      title,
      subtitle: `${events.length} activity events`,
      templateId: "analyticsReport",
      orientation: "landscape",
      showSummary: true,
      showTotals: false,
      showPageNumbers: true,
      generatedAt: new Date().toISOString(),
      generatedBy: "Audit Trail",
    },
    sheets: [
      {
        name: "Audit",
        columns: [
          { id: "timestamp", label: "Timestamp", format: "text", width: 18 },
          { id: "user", label: "User", format: "text", width: 22 },
          { id: "module", label: "Module", format: "text", width: 14 },
          { id: "action", label: "Action", format: "text", width: 12 },
          { id: "entity", label: "Entity", format: "text", width: 12 },
          { id: "entityId", label: "Entity ID", format: "text", width: 16 },
          { id: "summary", label: "Summary", format: "text", width: 36 },
        ],
        rows: events.map((e) => ({
          timestamp: formatAuditTimestamp(e.timestamp),
          user: e.user,
          module: AUDIT_MODULE_LABELS[e.module] ?? e.module,
          action: AUDIT_ACTION_LABELS[e.action] ?? e.action,
          entity: e.entity,
          entityId: e.entityId,
          summary: e.summary ?? e.entityLabel ?? "",
        })),
      },
    ],
    summary: [
      { label: "Events", value: events.length },
      { label: "Modules", value: new Set(events.map((e) => e.module)).size },
      { label: "Users", value: new Set(events.map((e) => e.user)).size },
    ],
    fileName: title,
  };
}

export async function exportAuditEvents(
  events: AuditEvent[],
  type: ExportTypeValue = ExportType.PDF
): Promise<ExportResult> {
  const request = buildAuditExportRequest(events, type);
  return prepareExport(request, type);
}

export { ExportType };
