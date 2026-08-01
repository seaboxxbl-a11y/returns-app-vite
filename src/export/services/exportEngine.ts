/**
 * Universal Export Engine entrypoint (Sprint A10).
 *
 * prepareExport(report, ExportType.PDF)
 * prepareExport(request) // when type is already on the request
 *
 * No business calculations. No Firestore. Prepared data only.
 */

import type {
  ExportRequest,
  ExportResult,
  ExportType as ExportTypeValue,
} from "../models/ExportTypes";
import { ExportType } from "../models/ExportTypes";
import { applyTemplateDefaults } from "../templates/templateRegistry";
import { nowIso } from "../utils/formatters";
import { exportToCsv } from "./csvExporter";
import { exportToExcel } from "./excelExporter";
import { exportToPdf } from "./pdfExporter";
import { exportToPrint } from "./printExporter";

function normalizeRequest(
  report: ExportRequest | Omit<ExportRequest, "type">,
  type?: ExportTypeValue
): ExportRequest {
  const resolvedType = type ?? ("type" in report ? report.type : undefined);
  if (!resolvedType) {
    throw new Error("Export type is required.");
  }

  const request: ExportRequest = {
    ...(report as ExportRequest),
    type: resolvedType,
    meta: applyTemplateDefaults({
      ...report.meta,
      generatedAt: report.meta.generatedAt || nowIso(),
    }),
    sheets: report.sheets ?? [],
  };

  return request;
}

/**
 * Prepare and execute an export from any module's prepared payload.
 */
export async function prepareExport(
  report: ExportRequest | Omit<ExportRequest, "type">,
  type?: ExportTypeValue
): Promise<ExportResult> {
  const request = normalizeRequest(report, type);

  switch (request.type) {
    case ExportType.PDF:
    case "pdf":
      return exportToPdf(request);
    case ExportType.EXCEL:
    case "excel":
      return exportToExcel(request);
    case ExportType.CSV:
    case "csv":
      return exportToCsv(request);
    case ExportType.PRINT:
    case "print":
      return exportToPrint(request);
    case ExportType.WORD:
    case "word":
      return {
        ok: false,
        type: "word",
        fileName: "",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        unsupported: true,
        message: "Word export is reserved for a future sprint.",
      };
    case ExportType.IMAGE:
    case "image":
      return {
        ok: false,
        type: "image",
        fileName: "",
        mimeType: "image/png",
        unsupported: true,
        message: "Image export is reserved for a future sprint.",
      };
    default:
      return {
        ok: false,
        type: request.type,
        fileName: "",
        mimeType: "application/octet-stream",
        message: `Unsupported export type: ${String(request.type)}`,
      };
  }
}

export { ExportType };
