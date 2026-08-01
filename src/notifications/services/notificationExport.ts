/**
 * Notifications → Universal Export Engine (Sprint A13).
 */

import {
  ExportType,
  prepareExport,
  type ExportResult,
  type ExportType as ExportTypeValue,
} from "../../export";
import type { AppNotification } from "../models/NotificationTypes";
import { formatNotificationTime } from "../utils/filters";
import {
  NOTIFICATION_SOURCE_LABELS,
  NOTIFICATION_TYPE_LABELS,
} from "../utils/labels";

export async function exportNotifications(
  items: AppNotification[],
  type: ExportTypeValue = ExportType.PDF
): Promise<ExportResult> {
  return prepareExport(
    {
      type,
      meta: {
        title: "Notification Centre",
        subtitle: `${items.length} notifications`,
        templateId: "analyticsReport",
        orientation: "landscape",
        showSummary: true,
        generatedAt: new Date().toISOString(),
        generatedBy: "Notification Centre",
      },
      sheets: [
        {
          name: "Notifications",
          columns: [
            { id: "createdAt", label: "Created", format: "text", width: 18 },
            { id: "type", label: "Type", format: "text", width: 12 },
            { id: "source", label: "Source", format: "text", width: 14 },
            { id: "status", label: "Status", format: "text", width: 10 },
            { id: "priority", label: "Priority", format: "text", width: 10 },
            { id: "title", label: "Title", format: "text", width: 24 },
            { id: "body", label: "Body", format: "text", width: 40 },
          ],
          rows: items.map((n) => ({
            createdAt: formatNotificationTime(n.createdAt),
            type: NOTIFICATION_TYPE_LABELS[n.type],
            source: NOTIFICATION_SOURCE_LABELS[n.source],
            status: n.status,
            priority: n.priority,
            title: n.title,
            body: n.body,
          })),
        },
      ],
      summary: [
        { label: "Total", value: items.length },
        {
          label: "Unread",
          value: items.filter((n) => n.status === "unread").length,
        },
        {
          label: "Critical",
          value: items.filter((n) => n.type === "critical").length,
        },
      ],
      fileName: "Notification_Centre",
    },
    type
  );
}

export { ExportType };
