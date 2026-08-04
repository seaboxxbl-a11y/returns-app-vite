/**
 * Professional single-chart PNG / PDF export (UI only).
 * Draws an executive report from chart data — never screenshots the dashboard chrome.
 */

import { jsPDF } from "jspdf";
import { saveAs } from "file-saver";
import {
  formatGeneratedAt,
  loadSeaboxxLogoDataUrl,
  SEABOXX_BRAND,
  type ChartReportMeta,
} from "../branding/seaboxxBrand";
import { formatAnalyticsValue } from "../utils/formatAnalytics";

export type ChartReportRow = {
  name: string;
  value: number;
};

export type ChartReportExportRequest = {
  meta: ChartReportMeta;
  metricLabel: string;
  rows: ChartReportRow[];
  /** Optional KPI highlight shown under the chart. */
  kpiValue?: number | null;
  kpiFormat?: "currency" | "number" | "percent" | "integer";
  format?: "png" | "pdf";
};

function filterUnknown(rows: ChartReportRow[]): ChartReportRow[] {
  return rows.filter(
    (r) =>
      r.name &&
      r.name.trim() !== "" &&
      r.name.trim().toLowerCase() !== "unknown"
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** High-resolution white canvas report. */
export async function renderChartReportCanvas(
  request: ChartReportExportRequest
): Promise<HTMLCanvasElement> {
  const rows = filterUnknown(request.rows).slice(0, 20);
  const scale = 2;
  const W = 1400;
  const H = 900;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(scale, scale);

  // White background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  const margin = 48;
  let y = margin;

  // Logo (square, never stretch)
  const logoUrl = await loadSeaboxxLogoDataUrl();
  const logoImg = logoUrl ? await loadImage(logoUrl) : null;
  const logoSize = 72;
  if (logoImg) {
    ctx.drawImage(logoImg, margin, y, logoSize, logoSize);
  } else {
    ctx.strokeStyle = "#0f172a";
    ctx.strokeRect(margin, y, logoSize, logoSize);
    ctx.fillStyle = "#0f172a";
    ctx.font = "600 14px Georgia, serif";
    ctx.fillText("S", margin + 28, y + 42);
  }

  const textLeft = margin + logoSize + 20;
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 22px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(SEABOXX_BRAND.productName, textLeft, y + 28);
  ctx.font = "600 18px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "#0e7490";
  ctx.fillText(request.meta.reportTitle, textLeft, y + 54);

  y = margin + logoSize + 28;

  ctx.fillStyle = "#475569";
  ctx.font = "400 13px 'Segoe UI', system-ui, sans-serif";
  const metaBits = [
    request.meta.periodLabel ? `Period: ${request.meta.periodLabel}` : null,
    request.meta.comparisonLabel
      ? `Comparison: ${request.meta.comparisonLabel}`
      : null,
    `Generated: ${formatGeneratedAt(request.meta.generatedAt)}`,
  ].filter(Boolean) as string[];
  for (const line of metaBits) {
    ctx.fillText(line, margin, y);
    y += 18;
  }
  if (request.meta.filtersLabel) {
    const flines = wrapText(
      ctx,
      `Filters: ${request.meta.filtersLabel}`,
      W - margin * 2
    );
    for (const fl of flines.slice(0, 3)) {
      ctx.fillText(fl, margin, y);
      y += 18;
    }
  }

  y += 8;
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(margin, y);
  ctx.lineTo(W - margin, y);
  ctx.stroke();
  y += 24;

  // KPI highlight
  if (request.kpiValue != null && Number.isFinite(request.kpiValue)) {
    const kind =
      request.kpiFormat === "percent"
        ? "percent"
        : request.kpiFormat === "integer"
          ? "integer"
          : request.kpiFormat === "number"
            ? "number"
            : "currency";
    const kpiText = formatAnalyticsValue(request.kpiValue, kind);
    drawRoundedRect(ctx, margin, y, 320, 64, 10);
    ctx.fillStyle = "#ecfeff";
    ctx.fill();
    ctx.strokeStyle = "#a5f3fc";
    ctx.stroke();
    ctx.fillStyle = "#0e7490";
    ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(request.metricLabel, margin + 16, y + 24);
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 22px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(kpiText, margin + 16, y + 50);
    y += 84;
  }

  // Chart area
  const chartTop = y;
  const chartBottom = H - 110;
  const chartLeft = margin + 80;
  const chartRight = W - margin;
  const chartHeight = chartBottom - chartTop;
  const chartWidth = chartRight - chartLeft;

  const maxVal = Math.max(...rows.map((r) => Math.abs(r.value)), 1);
  const barGap = 8;
  const barW = Math.max(
    12,
    (chartWidth - barGap * Math.max(rows.length - 1, 0)) / Math.max(rows.length, 1)
  );

  // Axes
  ctx.strokeStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.moveTo(chartLeft, chartTop);
  ctx.lineTo(chartLeft, chartBottom);
  ctx.lineTo(chartRight, chartBottom);
  ctx.stroke();

  ctx.fillStyle = "#64748b";
  ctx.font = "400 11px 'Segoe UI', system-ui, sans-serif";
  for (let i = 0; i <= 4; i++) {
    const gy = chartBottom - (chartHeight * i) / 4;
    const val = (maxVal * i) / 4;
    ctx.strokeStyle = "#f1f5f9";
    ctx.beginPath();
    ctx.moveTo(chartLeft, gy);
    ctx.lineTo(chartRight, gy);
    ctx.stroke();
    ctx.fillStyle = "#64748b";
    ctx.textAlign = "right";
    ctx.fillText(formatAnalyticsValue(val, "number"), chartLeft - 8, gy + 4);
  }
  ctx.textAlign = "left";

  const palette = [
    "#0891b2",
    "#0d9488",
    "#7c3aed",
    "#d97706",
    "#e11d48",
    "#2563eb",
    "#059669",
    "#9333ea",
  ];

  rows.forEach((row, i) => {
    const h = (Math.abs(row.value) / maxVal) * (chartHeight - 8);
    const x = chartLeft + i * (barW + barGap);
    const by = chartBottom - h;
    ctx.fillStyle = palette[i % palette.length];
    drawRoundedRect(ctx, x, by, barW, h, 4);
    ctx.fill();

    ctx.save();
    ctx.translate(x + barW / 2, chartBottom + 12);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = "#334155";
    ctx.font = "400 10px 'Segoe UI', system-ui, sans-serif";
    const label =
      row.name.length > 18 ? `${row.name.slice(0, 16)}…` : row.name;
    ctx.fillText(label, 0, 0);
    ctx.restore();
  });

  // Footer
  const footerY = H - 56;
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(margin, footerY - 12);
  ctx.lineTo(W - margin, footerY - 12);
  ctx.stroke();
  ctx.fillStyle = "#0f172a";
  ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(SEABOXX_BRAND.companyName, margin, footerY);
  ctx.font = "400 11px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "#64748b";
  ctx.fillText(
    `BRN: ${SEABOXX_BRAND.brn}    VAT: ${SEABOXX_BRAND.vat}`,
    margin,
    footerY + 16
  );
  ctx.fillText(
    `${SEABOXX_BRAND.addressLines.join(", ")}    Tel ${SEABOXX_BRAND.telephone}`,
    margin,
    footerY + 32
  );

  return canvas;
}

export async function exportChartReportPng(
  request: ChartReportExportRequest
): Promise<void> {
  const canvas = await renderChartReportCanvas(request);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png")
  );
  if (!blob) throw new Error("PNG export failed");
  const name = `${request.meta.reportTitle.replace(/[^\w\-]+/g, "_")}.png`;
  saveAs(blob, name);
}

export async function exportChartReportPdf(
  request: ChartReportExportRequest
): Promise<void> {
  const canvas = await renderChartReportCanvas(request);
  const img = canvas.toDataURL("image/png");
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  // White page already; fit image with small margins
  const margin = 6;
  const usableW = pageW - margin * 2;
  const usableH = pageH - margin * 2;
  const imgRatio = canvas.width / canvas.height;
  let drawW = usableW;
  let drawH = drawW / imgRatio;
  if (drawH > usableH) {
    drawH = usableH;
    drawW = drawH * imgRatio;
  }
  const x = (pageW - drawW) / 2;
  const y = (pageH - drawH) / 2;
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageW, pageH, "F");
  doc.addImage(img, "PNG", x, y, drawW, drawH, undefined, "FAST");
  const name = `${request.meta.reportTitle.replace(/[^\w\-]+/g, "_")}.pdf`;
  doc.save(name);
}
