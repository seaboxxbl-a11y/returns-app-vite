import jsPDF from "jspdf";
import { DEFAULT_SEABOXX_COMPANY } from "../../export/utils/companyDefaults";
import { formatDisplayDate } from "./dueDateCalculator";
import type { RemittanceAdviceData } from "../types/remittance";

const MARGIN = 14;
const PAGE_W = 210;
const PAGE_H = 297;
const FOOTER_Y = PAGE_H - 10;

function formatMoney(currency: string, amount: number): string {
  return `${currency} ${amount.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function drawCompanyHeader(doc: jsPDF, yStart: number): number {
  const company = DEFAULT_SEABOXX_COMPANY;
  let y = yStart;

  doc.setDrawColor(14, 116, 144);
  doc.setFillColor(236, 254, 255);
  doc.roundedRect(MARGIN, y, 16, 16, 1, 1, "FD");
  doc.setFontSize(5.5);
  doc.setTextColor(14, 116, 144);
  doc.text("SEABOXX", MARGIN + 8, y + 9, { align: "center" });

  const textX = MARGIN + 20;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(14, 116, 144);
  doc.text(company.name.toUpperCase(), textX, y + 5);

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
  const contact = [company.telephone, company.email].filter(Boolean).join("  ·  ");
  if (contact) {
    doc.text(contact, textX, ly);
    ly += 3.5;
  }

  y = Math.max(y + 20, ly + 2);
  doc.setDrawColor(14, 116, 144);
  doc.setLineWidth(0.5);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  return y + 8;
}

function drawTitleBlock(doc: jsPDF, data: RemittanceAdviceData, y: number): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text("Remittance Advice", MARGIN, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);

  const metaRows: [string, string][] = [
    ["Remittance Number", data.referenceNumber],
    ["Date", formatDisplayDate(data.generatedAt.slice(0, 10))],
    ["Supplier", data.supplierName],
  ];
  if (data.supplierContactName) metaRows.push(["Contact", data.supplierContactName]);
  if (data.supplierEmail) metaRows.push(["Email", data.supplierEmail]);
  if (data.supplierPhone) metaRows.push(["Phone", data.supplierPhone]);
  if (data.supplierCountry) metaRows.push(["Country", data.supplierCountry]);

  for (const [label, value] of metaRows) {
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, MARGIN, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, MARGIN + 38, y);
    y += 5;
  }

  return y + 4;
}

function drawPaymentSummary(doc: jsPDF, data: RemittanceAdviceData, y: number): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Payment Summary", MARGIN, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);

  const rows: [string, string][] = [
    ["Payment Date", formatDisplayDate(data.paymentDate)],
    ["Payment Reference", data.paymentReference ?? "—"],
    ["Payment Method", data.paidVia],
    ["Currency", data.currency],
    ["Payment Amount", formatMoney(data.currency, data.paymentAmount)],
    ["Allocated to Invoices", formatMoney(data.currency, data.allocatedAmount)],
    ["Unallocated", formatMoney(data.currency, data.unallocatedAmount)],
  ];

  for (const [label, value] of rows) {
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, MARGIN, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, MARGIN + 46, y);
    y += 5;
  }

  return y + 6;
}

type TableCol = { label: string; width: number; align: "left" | "right" };

const TABLE_COLS: TableCol[] = [
  { label: "Invoice No.", width: 28, align: "left" },
  { label: "Invoice Date", width: 24, align: "left" },
  { label: "Due Date", width: 24, align: "left" },
  { label: "Invoice Amount", width: 30, align: "right" },
  { label: "Amount Allocated", width: 32, align: "right" },
  { label: "Remaining", width: 28, align: "right" },
];

function drawTableHeader(doc: jsPDF, y: number): number {
  doc.setFillColor(241, 245, 249);
  doc.rect(MARGIN, y - 4, PAGE_W - MARGIN * 2, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(51, 65, 85);

  let x = MARGIN + 1;
  for (const col of TABLE_COLS) {
    const textX = col.align === "right" ? x + col.width - 1 : x + 1;
    doc.text(col.label, textX, y, { align: col.align });
    x += col.width;
  }
  return y + 6;
}

function drawTableRow(
  doc: jsPDF,
  line: RemittanceAdviceData["lines"][number],
  currency: string,
  y: number
): number {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);

  const cells = [
    line.invoiceNumber,
    formatDisplayDate(line.invoiceDate),
    formatDisplayDate(line.dueDate),
    formatMoney(currency, line.invoiceAmount),
    formatMoney(currency, line.amountAllocated),
    formatMoney(currency, line.remaining),
  ];

  let x = MARGIN + 1;
  for (let i = 0; i < TABLE_COLS.length; i++) {
    const col = TABLE_COLS[i];
    const textX = col.align === "right" ? x + col.width - 1 : x + 1;
    doc.text(String(cells[i]), textX, y, { align: col.align, maxWidth: col.width - 2 });
    x += col.width;
  }
  return y + 5;
}

function drawTableTotals(doc: jsPDF, data: RemittanceAdviceData, y: number): number {
  doc.setDrawColor(203, 213, 225);
  doc.line(MARGIN, y - 2, PAGE_W - MARGIN, y - 2);
  y += 2;

  const totalInvoice = data.lines.reduce((s, r) => s + r.invoiceAmount, 0);
  const totalAllocated = data.lines.reduce((s, r) => s + r.amountAllocated, 0);
  const totalRemaining = data.lines.reduce((s, r) => s + r.remaining, 0);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);

  let x = MARGIN + 1;
  const totalCells = [
    "TOTAL",
    "",
    "",
    formatMoney(data.currency, totalInvoice),
    formatMoney(data.currency, totalAllocated),
    formatMoney(data.currency, totalRemaining),
  ];

  for (let i = 0; i < TABLE_COLS.length; i++) {
    const col = TABLE_COLS[i];
    const textX = col.align === "right" ? x + col.width - 1 : x + 1;
    doc.text(String(totalCells[i]), textX, y, { align: col.align });
    x += col.width;
  }
  return y + 8;
}

function drawFooter(doc: jsPDF, pageNum: number, totalPages: number): void {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "This remittance advice confirms payment allocation to the invoices listed above.",
    MARGIN,
    FOOTER_Y - 4
  );
  doc.text(`Page ${pageNum} of ${totalPages}`, PAGE_W - MARGIN, FOOTER_Y, {
    align: "right",
  });
}

export async function buildRemittanceAdvicePdfBlob(
  data: RemittanceAdviceData
): Promise<Blob> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const rowHeight = 5;
  let y = MARGIN;
  let pageNum = 1;

  y = drawCompanyHeader(doc, y);
  y = drawTitleBlock(doc, data, y);
  y = drawPaymentSummary(doc, data, y);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Invoice Allocations", MARGIN, y);
  y += 6;
  y = drawTableHeader(doc, y);

  for (const line of data.lines) {
    if (y + rowHeight > FOOTER_Y - 12) {
      doc.addPage();
      pageNum += 1;
      y = MARGIN;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text("Invoice Allocations (continued)", MARGIN, y);
      y += 6;
      y = drawTableHeader(doc, y);
    }
    y = drawTableRow(doc, line, data.currency, y);
  }

  if (y + 12 > FOOTER_Y - 8) {
    doc.addPage();
    pageNum += 1;
    y = MARGIN;
  }
  y = drawTableTotals(doc, data, y);

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawFooter(doc, p, totalPages);
  }

  return doc.output("blob");
}

export function remittancePdfFileName(referenceNumber: string): string {
  return `remittance-${referenceNumber.replace(/[^a-zA-Z0-9-]/g, "_")}.pdf`;
}
