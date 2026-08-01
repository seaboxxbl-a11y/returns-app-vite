/**
 * Print exporter — professional HTML layout for browser print (Sprint A10).
 */

import type { ExportRequest, ExportResult } from "../models/ExportTypes";
import { resolveCompany } from "../utils/companyDefaults";
import {
  formatExportCell,
  formatTimestamp,
  guessOrientation,
  nowIso,
  safeFileName,
} from "../utils/formatters";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildPrintHtml(request: ExportRequest): string {
  const company = resolveCompany(request.company);
  const meta = request.meta;
  const generatedAt = meta.generatedAt || nowIso();
  const sheet = request.sheets[0];
  const orientation = guessOrientation(
    sheet?.columns.length ?? 0,
    meta.orientation
  );

  const logo = company.logoDataUrl
    ? `<img src="${company.logoDataUrl}" alt="Logo" class="logo" />`
    : `<div class="logo-ph">LOGO</div>`;

  const summaryHtml =
    meta.showSummary !== false && request.summary?.length
      ? `<section class="summary"><h2>Summary</h2><ul>${request.summary
          .map(
            (s) =>
              `<li><span>${escapeHtml(String(s.label))}</span><strong>${escapeHtml(
                String(s.value)
              )}</strong></li>`
          )
          .join("")}</ul></section>`
      : "";

  const tables = request.sheets
    .map((sh) => {
      const head = sh.columns
        .map((c) => `<th>${escapeHtml(c.label)}</th>`)
        .join("");
      const body = sh.rows
        .map(
          (row) =>
            `<tr>${sh.columns
              .map((c) => {
                const raw = row[c.id];
                const text = formatExportCell(raw, c.format);
                const neg =
                  typeof raw === "number" && raw < 0 ? ' class="neg"' : "";
                return `<td${neg}>${escapeHtml(text)}</td>`;
              })
              .join("")}</tr>`
        )
        .join("");
      const totals =
        meta.showTotals !== false && sh.totals
          ? `<tfoot><tr>${sh.columns
              .map((c, i) => {
                if (i === 0) return "<td><strong>Totals</strong></td>";
                const v = sh.totals?.[c.id];
                return `<td><strong>${escapeHtml(
                  v == null ? "" : formatExportCell(v, c.format)
                )}</strong></td>`;
              })
              .join("")}</tr></tfoot>`
          : "";
      return `<section class="sheet"><h2>${escapeHtml(
        sh.name
      )}</h2><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${totals}</table></section>`;
    })
    .join("");

  const notes =
    meta.showNotes !== false && (request.notes || meta.notes)
      ? `<section class="notes"><h2>Notes</h2><p>${escapeHtml(
          request.notes || meta.notes || ""
        )}</p></section>`
      : "";

  const signatures =
    meta.showSignature !== false && request.signatures?.length
      ? `<section class="signatures">${request.signatures
          .map(
            (s) =>
              `<div class="sig"><div class="sig-line"></div><p>${escapeHtml(
                s.label
              )}${s.name ? `<br/><span>${escapeHtml(s.name)}</span>` : ""}</p></div>`
          )
          .join("")}</section>`
      : "";

  const photos =
    meta.showPhotos !== false && request.photos?.length
      ? `<section class="photos"><h2>Photos</h2><div class="photo-grid">${request.photos
          .map((p) =>
            p.dataUrl
              ? `<figure><img src="${p.dataUrl}" alt="${escapeHtml(
                  p.label || "Photo"
                )}" /><figcaption>${escapeHtml(
                  p.caption || p.label || ""
                )}</figcaption></figure>`
              : `<figure class="photo-ph"><span>${escapeHtml(
                  p.label || "Photo placeholder"
                )}</span></figure>`
          )
          .join("")}</div></section>`
      : "";

  const receiptExtra = request.paymentReceipt?.qrPlaceholder
    ? `<section class="qr"><div class="qr-box">QR CODE PLACEHOLDER</div></section>`
    : "";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(meta.title)}</title>
<style>
  @page { size: A4 ${orientation}; margin: 14mm 12mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; font-size: 11px; margin: 0; }
  .header { display: flex; gap: 16px; align-items: flex-start; border-bottom: 2px solid #0e7490; padding-bottom: 12px; margin-bottom: 14px; }
  .logo, .logo-ph { width: 64px; height: 64px; object-fit: contain; }
  .logo-ph { display:flex;align-items:center;justify-content:center;background:#ecfeff;border:1px dashed #67e8f9;color:#0e7490;font-size:10px;font-weight:700; }
  .company h1 { margin: 0; font-size: 18px; color: #0e7490; }
  .company p { margin: 2px 0; color: #475569; }
  .doc-title { margin: 10px 0 4px; font-size: 16px; }
  .meta { color: #64748b; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  thead { display: table-header-group; }
  th { background: #f1f5f9; text-align: left; padding: 6px 7px; border-bottom: 1px solid #cbd5e1; font-size: 10px; text-transform: uppercase; letter-spacing: .03em; }
  td { padding: 5px 7px; border-bottom: 1px solid #e2e8f0; }
  tr { page-break-inside: avoid; }
  .neg { color: #be123c; }
  .summary ul { list-style: none; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; }
  .summary li { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px dotted #cbd5e1; padding: 3px 0; }
  .signatures { display: flex; gap: 40px; margin-top: 28px; }
  .sig { flex: 1; }
  .sig-line { border-bottom: 1px solid #94a3b8; height: 40px; margin-bottom: 6px; }
  .photo-grid { display: flex; flex-wrap: wrap; gap: 10px; }
  .photo-grid img { max-width: 160px; max-height: 120px; border: 1px solid #cbd5e1; }
  .photo-ph { width: 160px; height: 100px; border: 1px dashed #94a3b8; display:flex;align-items:center;justify-content:center;color:#64748b; }
  .qr-box { width: 96px; height: 96px; border: 1px dashed #64748b; display:flex;align-items:center;justify-content:center;font-size:9px;color:#64748b; }
  .footer { margin-top: 18px; border-top: 1px solid #cbd5e1; padding-top: 8px; color: #64748b; font-size: 10px; display:flex; justify-content: space-between; }
  @media print { .no-print { display: none !important; } }
</style>
</head>
<body>
  <header class="header">
    ${logo}
    <div class="company">
      <h1>${escapeHtml(company.name)}</h1>
      ${(company.addressLines ?? []).map((l) => `<p>${escapeHtml(l)}</p>`).join("")}
      <p>${escapeHtml([company.vat, company.brn].filter(Boolean).join(" · "))}</p>
      <p>${escapeHtml([company.telephone, company.website].filter(Boolean).join(" · "))}</p>
    </div>
  </header>
  <h2 class="doc-title">${escapeHtml(meta.title)}</h2>
  ${meta.subtitle ? `<p class="meta">${escapeHtml(meta.subtitle)}</p>` : ""}
  <p class="meta">
    ${meta.periodLabel ? `Period: ${escapeHtml(meta.periodLabel)} · ` : ""}
    Generated: ${escapeHtml(formatTimestamp(generatedAt))}
    ${meta.generatedBy ? ` · By: ${escapeHtml(meta.generatedBy)}` : ""}
  </p>
  ${summaryHtml}
  ${tables}
  ${notes}
  ${signatures}
  ${photos}
  ${receiptExtra}
  <footer class="footer">
    <span>${escapeHtml(company.name)} · Confidential</span>
    <span class="page">Page numbers via browser print</span>
  </footer>
</body>
</html>`;
}

export function exportToPrint(request: ExportRequest): ExportResult {
  const html = buildPrintHtml(request);
  const fileName = safeFileName(
    request.fileName || request.meta.title || "export",
    "html"
  );

  if (!request.returnBlobOnly && typeof window !== "undefined") {
    const w = window.open("", "_blank", "noopener,noreferrer,width=1024,height=768");
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      w.focus();
      // Allow layout then print
      setTimeout(() => {
        try {
          w.print();
        } catch {
          /* user may cancel */
        }
      }, 250);
    }
  }

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  return {
    ok: true,
    type: "print",
    fileName,
    mimeType: "text/html;charset=utf-8",
    blob,
    printHtml: html,
  };
}
