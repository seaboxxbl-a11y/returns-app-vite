/**
 * PDF exporter — professional A4 layout (Sprint A10).
 * Uses jsPDF already in the project. No business calculations.
 */

import { jsPDF } from "jspdf";
import { saveAs } from "file-saver";
import type {
  ExportColumn,
  ExportRequest,
  ExportResult,
  ExportRow,
  ExportSheet,
} from "../models/ExportTypes";
import { estimateColumnWidths, normalizeWidths } from "../utils/columnSizing";
import { resolveCompany } from "../utils/companyDefaults";
import {
  formatExportCell,
  formatTimestamp,
  guessOrientation,
  nowIso,
  safeFileName,
} from "../utils/formatters";

type PageSize = { w: number; h: number };

function pageSize(orientation: "portrait" | "landscape"): PageSize {
  // A4 in mm
  return orientation === "landscape" ? { w: 297, h: 210 } : { w: 210, h: 297 };
}

function drawHeader(
  doc: jsPDF,
  request: ExportRequest,
  page: PageSize,
  margin: number
): number {
  const company = resolveCompany(request.company);
  let y = margin;

  // Logo placeholder
  doc.setDrawColor(103, 232, 249);
  doc.setFillColor(236, 254, 255);
  doc.roundedRect(margin, y, 18, 18, 1, 1, "FD");
  doc.setFontSize(6);
  doc.setTextColor(14, 116, 144);
  doc.text("LOGO", margin + 9, y + 10, { align: "center" });

  if (company.logoDataUrl) {
    try {
      doc.addImage(company.logoDataUrl, "PNG", margin, y, 18, 18);
    } catch {
      /* keep placeholder */
    }
  }

  const textX = margin + 22;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(14, 116, 144);
  doc.text(company.name, textX, y + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  let ly = y + 9;
  for (const line of company.addressLines ?? []) {
    doc.text(line, textX, ly);
    ly += 3.5;
  }
  const ids = [company.vat, company.brn].filter(Boolean).join("  ·  ");
  if (ids) {
    doc.text(ids, textX, ly);
    ly += 3.5;
  }
  const contact = [company.telephone, company.website].filter(Boolean).join("  ·  ");
  if (contact) {
    doc.text(contact, textX, ly);
    ly += 3.5;
  }

  y = Math.max(y + 22, ly + 2);
  doc.setDrawColor(14, 116, 144);
  doc.setLineWidth(0.6);
  doc.line(margin, y, page.w - margin, y);
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(request.meta.title, margin, y);
  y += 5;

  if (request.meta.subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(request.meta.subtitle, margin, y);
    y += 4;
  }

  const generatedAt = request.meta.generatedAt || nowIso();
  const metaLine = [
    request.meta.periodLabel ? `Period: ${request.meta.periodLabel}` : null,
    `Generated: ${formatTimestamp(generatedAt)}`,
    request.meta.generatedBy ? `By: ${request.meta.generatedBy}` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(metaLine, margin, y);
  y += 6;

  return y;
}

function drawFooter(
  doc: jsPDF,
  request: ExportRequest,
  page: PageSize,
  margin: number,
  pageNumber: number,
  pageCount: number
): void {
  const company = resolveCompany(request.company);
  const y = page.h - margin + 2;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(margin, y - 4, page.w - margin, y - 4);
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`${company.name} · Confidential`, margin, y);
  if (request.meta.showPageNumbers !== false) {
    doc.text(`Page ${pageNumber} of ${pageCount}`, page.w - margin, y, {
      align: "right",
    });
  }
}

function drawSummary(
  doc: jsPDF,
  request: ExportRequest,
  page: PageSize,
  margin: number,
  startY: number
): number {
  if (request.meta.showSummary === false || !request.summary?.length) return startY;
  let y = startY;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Summary", margin, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const colW = (page.w - margin * 2) / 2;
  request.summary.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = margin + col * colW;
    const yy = y + row * 5;
    doc.setTextColor(100, 116, 139);
    doc.text(String(item.label), x, yy);
    doc.setTextColor(15, 23, 42);
    doc.text(String(item.value), x + colW - 4, yy, { align: "right" });
  });
  y += Math.ceil(request.summary.length / 2) * 5 + 4;
  return y;
}

function drawTableBlock(
  doc: jsPDF,
  sheet: ExportSheet,
  page: PageSize,
  margin: number,
  startY: number,
  request: ExportRequest,
  onNewPage: () => number
): number {
  const columns = sheet.columns;
  const usable = page.w - margin * 2;
  const widths = normalizeWidths(
    estimateColumnWidths(columns, sheet.rows),
    usable
  );
  const rowH = 5.2;
  const headerH = 6;

  const paintHeader = (y: number) => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y - 3.8, usable, headerH, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    let x = margin;
    columns.forEach((col, i) => {
      const align = col.align ?? (col.format && col.format !== "text" ? "right" : "left");
      const tx = align === "right" ? x + widths[i] - 1 : x + 1;
      doc.text(col.label, tx, y, { align: align === "right" ? "right" : "left" });
      x += widths[i];
    });
    return y + headerH - 1;
  };

  let y = startY;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(sheet.name, margin, y);
  y += 5;
  y = paintHeader(y);

  const drawRow = (row: ExportRow, isTotal = false) => {
    if (y + rowH > page.h - margin - 10) {
      y = onNewPage();
      y = paintHeader(y);
    }
    doc.setFont("helvetica", isTotal ? "bold" : "normal");
    doc.setFontSize(7.5);
    let x = margin;
    columns.forEach((col: ExportColumn, i) => {
      const raw = isTotal
        ? i === 0
          ? "Totals"
          : sheet.totals?.[col.id]
        : row[col.id];
      const text = isTotal && i === 0
        ? "Totals"
        : formatExportCell(raw as string | number | null, col.format);
      const align = col.align ?? (col.format && col.format !== "text" ? "right" : "left");
      if (typeof raw === "number" && raw < 0) {
        doc.setTextColor(190, 18, 60);
      } else {
        doc.setTextColor(15, 23, 42);
      }
      const tx = align === "right" ? x + widths[i] - 1 : x + 1;
      const clipped = doc.splitTextToSize(text, widths[i] - 2)[0] ?? "";
      doc.text(clipped, tx, y, { align: align === "right" ? "right" : "left" });
      x += widths[i];
    });
    y += rowH;
  };

  for (const row of sheet.rows) {
    drawRow(row);
  }

  if (request.meta.showTotals !== false && sheet.totals) {
    drawRow({}, true);
  }

  return y + 3;
}

export async function exportToPdf(request: ExportRequest): Promise<ExportResult> {
  if (!request.sheets.length && !request.paymentReceipt) {
    return {
      ok: false,
      type: "pdf",
      fileName: "",
      mimeType: "application/pdf",
      message: "No sheet data provided.",
    };
  }

  const colCount = request.sheets[0]?.columns.length ?? 4;
  const orientation = guessOrientation(colCount, request.meta.orientation);
  const page = pageSize(orientation);
  const margin = 12;

  const doc = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  });

  let pageNumber = 1;
  const startContent = () => drawHeader(doc, request, page, margin);

  let y = startContent();
  y = drawSummary(doc, request, page, margin, y);

  const ensureSpace = (need: number) => {
    if (y + need > page.h - margin - 12) {
      drawFooter(doc, request, page, margin, pageNumber, pageNumber);
      doc.addPage();
      pageNumber += 1;
      y = startContent();
    }
  };

  const onNewPage = () => {
    drawFooter(doc, request, page, margin, pageNumber, pageNumber);
    doc.addPage();
    pageNumber += 1;
    return startContent();
  };

  for (const sheet of request.sheets) {
    ensureSpace(20);
    y = drawTableBlock(doc, sheet, page, margin, y, request, onNewPage);
  }

  if (request.meta.showNotes !== false && (request.notes || request.meta.notes)) {
    ensureSpace(20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Notes", margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    const lines = doc.splitTextToSize(
      request.notes || request.meta.notes || "",
      page.w - margin * 2
    );
    for (const line of lines) {
      ensureSpace(6);
      doc.text(line, margin, y);
      y += 4;
    }
    y += 3;
  }

  if (request.meta.showSignature !== false && request.signatures?.length) {
    ensureSpace(35);
    y += 4;
    const boxW = (page.w - margin * 2 - 10) / Math.min(2, request.signatures.length);
    request.signatures.slice(0, 2).forEach((sig, i) => {
      const x = margin + i * (boxW + 10);
      doc.setDrawColor(148, 163, 184);
      doc.line(x, y + 14, x + boxW - 4, y + 14);
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(sig.label, x, y + 19);
      if (sig.name) doc.text(sig.name, x, y + 23);
    });
    y += 28;
  }

  if (request.meta.showPhotos !== false && request.photos?.length) {
    ensureSpace(40);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Photos", margin, y);
    y += 4;
    for (const photo of request.photos.slice(0, 6)) {
      ensureSpace(32);
      if (photo.dataUrl) {
        try {
          doc.addImage(photo.dataUrl, "JPEG", margin, y, 40, 28);
        } catch {
          doc.setDrawColor(148, 163, 184);
          doc.rect(margin, y, 40, 28);
          doc.setFontSize(7);
          doc.text(photo.label || "Photo", margin + 2, y + 14);
        }
      } else {
        doc.setDrawColor(148, 163, 184);
        doc.rect(margin, y, 40, 28);
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(photo.label || "Photo placeholder", margin + 2, y + 14);
      }
      if (photo.caption) {
        doc.setFontSize(7);
        doc.text(photo.caption, margin + 44, y + 8);
      }
      y += 32;
    }
  }

  if (request.paymentReceipt?.qrPlaceholder) {
    ensureSpace(30);
    doc.setDrawColor(100, 116, 139);
    doc.rect(margin, y, 28, 28);
    doc.setFontSize(6);
    doc.setTextColor(100, 116, 139);
    doc.text("QR CODE", margin + 14, y + 14, { align: "center" });
    doc.text("PLACEHOLDER", margin + 14, y + 18, { align: "center" });
  }

  // Finalize page numbers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawFooter(doc, request, page, margin, i, totalPages);
  }

  const blob = doc.output("blob");
  const fileName = safeFileName(
    request.fileName || request.meta.title || "export",
    "pdf"
  );

  if (!request.returnBlobOnly) {
    saveAs(blob, fileName);
  }

  return {
    ok: true,
    type: "pdf",
    fileName,
    mimeType: "application/pdf",
    blob,
  };
}
