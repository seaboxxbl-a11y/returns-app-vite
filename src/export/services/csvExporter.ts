/**
 * CSV exporter (Sprint A10).
 */

import type { ExportRequest, ExportResult } from "../models/ExportTypes";
import { CSV_UTF8_BOM, toCsvLine } from "../utils/csvEscape";
import { formatExportCell, safeFileName } from "../utils/formatters";
import { saveAs } from "file-saver";

export function exportToCsv(request: ExportRequest): ExportResult {
  const sheet = request.sheets[0];
  if (!sheet) {
    return {
      ok: false,
      type: "csv",
      fileName: "",
      mimeType: "text/csv",
      message: "No sheet data provided.",
    };
  }

  const lines: string[] = [];
  lines.push(toCsvLine(sheet.columns.map((c) => c.label)));

  for (const row of sheet.rows) {
    lines.push(
      toCsvLine(
        sheet.columns.map((c) => formatExportCell(row[c.id], c.format ?? "text"))
      )
    );
  }

  if (request.meta.showTotals !== false && sheet.totals) {
    lines.push(
      toCsvLine(
        sheet.columns.map((c, i) => {
          if (i === 0) return "Totals";
          const v = sheet.totals?.[c.id];
          return v == null ? "" : formatExportCell(v, c.format ?? "text");
        })
      )
    );
  }

  const content = CSV_UTF8_BOM + lines.join("\r\n");
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const fileName = safeFileName(request.fileName || request.meta.title || "export", "csv");

  if (!request.returnBlobOnly) {
    saveAs(blob, fileName);
  }

  return {
    ok: true,
    type: "csv",
    fileName,
    mimeType: "text/csv;charset=utf-8",
    blob,
  };
}
