/**
 * Thin Accountant export adapter (Sprint B5).
 * Wraps Universal Export Engine — no calculations, no Firestore.
 * Publishes platform events only after successful export.
 */

import { prepareExport } from "../../export/services/exportEngine";
import type {
  ExportRequest,
  ExportResult,
  ExportType,
} from "../../export/models/ExportTypes";
import { publishAccountantArtifactGenerated } from "../../platform/services/accountantPublisher";

export type AccountantExportKind =
  | "statement"
  | "journal"
  | "trialbalance"
  | "ledger"
  | "aging"
  | "report"
  | "export";

function mapKindToEvent(
  kind: AccountantExportKind
):
  | "statement.generated"
  | "journal.exported"
  | "trialbalance.generated"
  | "ledger.generated"
  | "aging.generated"
  | "report.generated"
  | "export.generated" {
  switch (kind) {
    case "statement":
      return "statement.generated";
    case "journal":
      return "journal.exported";
    case "trialbalance":
      return "trialbalance.generated";
    case "ledger":
      return "ledger.generated";
    case "aging":
      return "aging.generated";
    case "report":
      return "report.generated";
    default:
      return "export.generated";
  }
}

/**
 * Run prepareExport then publish accountant artifact events on success.
 */
export async function exportAccountantArtifact(args: {
  kind: AccountantExportKind;
  request: ExportRequest | Omit<ExportRequest, "type">;
  type?: ExportType;
  customerId?: string | null;
  customerName?: string | null;
  user?: string | null;
}): Promise<ExportResult> {
  const result = await prepareExport(args.request, args.type);

  if (result.ok) {
    try {
      const eventKind = mapKindToEvent(args.kind);
      publishAccountantArtifactGenerated({
        kind: eventKind,
        entityId: result.fileName || args.kind,
        customerId: args.customerId ?? null,
        customerName: args.customerName ?? null,
        user: args.user ?? null,
        format: result.type,
        fileName: result.fileName,
        summary: `Accountant ${args.kind} · ${result.fileName || result.type}`,
      });
      if (eventKind !== "export.generated") {
        publishAccountantArtifactGenerated({
          kind: "export.generated",
          entityId: result.fileName || args.kind,
          customerId: args.customerId ?? null,
          customerName: args.customerName ?? null,
          user: args.user ?? null,
          format: result.type,
          fileName: result.fileName,
        });
      }
    } catch {
      /* platform fan-out best-effort */
    }
  }

  return result;
}

/** Mark statement as sent after a successful send operation (email/WhatsApp/etc.). */
export function publishStatementSent(args: {
  statementId: string;
  customerId?: string | null;
  customerName?: string | null;
  user?: string | null;
}): void {
  publishAccountantArtifactGenerated({
    kind: "statement.sent",
    entityId: args.statementId,
    customerId: args.customerId ?? null,
    customerName: args.customerName ?? null,
    user: args.user ?? null,
    summary: `Statement sent · ${args.statementId}`,
  });
}
