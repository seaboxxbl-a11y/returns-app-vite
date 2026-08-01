/**
 * Template factories — map prepared tabular data into ExportRequest shells.
 */

import type {
  ExportMeta,
  ExportRequest,
  ExportSheet,
  ExportSummaryItem,
  ExportTemplateId,
  ExportType,
} from "../models/ExportTypes";
import { applyTemplateDefaults, getExportTemplate } from "./templateRegistry";

export function createTemplatedExportRequest(input: {
  templateId: ExportTemplateId;
  type: ExportType;
  title?: string;
  sheets: ExportSheet[];
  summary?: ExportSummaryItem[];
  notes?: string;
  generatedBy?: string;
  fileName?: string;
}): ExportRequest {
  const tpl = getExportTemplate(input.templateId);
  const meta: ExportMeta = applyTemplateDefaults({
    title: input.title ?? tpl?.name ?? "Export",
    templateId: input.templateId,
    generatedBy: input.generatedBy,
    generatedAt: new Date().toISOString(),
  });

  return {
    type: input.type,
    meta,
    sheets: input.sheets,
    summary: input.summary,
    notes: input.notes,
    fileName: input.fileName ?? meta.title,
  };
}

export * from "./templateRegistry";
export * from "./paymentReceiptTemplate";
