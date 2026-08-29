import jsPDF from "jspdf";
import { formatDisplayDate } from "./dueDateCalculator";
import { isSupplierCreditBalance } from "./statementDataBuilder";
import type { StatementLine, StatementOfAccountData } from "../types/statement";

const MARGIN = 14;
const PAGE_W = 210;
const PAGE_H = 297;
const FOOTER_Y = PAGE_H - 10;
const LOGO_SIZE_MM = 20;
const SUMMARY_VALUE_X = 96;

/** Statement PDF company block — not shared with export defaults. */
const STATEMENT_COMPANY = {
  name: "SEABOXX LTD",
  addressLines: ["Complexe Ventura Hotel", "Route Royale", "Grand-Baie"],
  vat: "VAT: VAT27147881",
  brn: "BRN: C12109281",
  telephone: "(+230) 269 18 12",
  emails: [
    "secretary@seaboxx.mu",
    "contact@seaboxx.mu",
    "stephanedriant@seaboxx.mu",
  ],
} as const;

let cachedLogoDataUrl: string | null | undefined;

async function loadSeaboxxLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl !== undefined) {
    return cachedLogoDataUrl;
  }
  try {
    const res = await fetch("/seaboxx-logo.png");
    if (!res.ok) {
      cachedLogoDataUrl = null;
      return null;
    }
    const blob = await res.blob();
    cachedLogoDataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    cachedLogoDataUrl = null;
  }
  return cachedLogoDataUrl;
}

function formatMoney(currency: string, amount: number): string {
  return `${currency} ${Math.abs(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatBalance(currency: string, balance: number): string {
  if (balance === 0) return formatMoney(currency, 0);
  if (isSupplierCreditBalance(balance)) {
    return `(${formatMoney(currency, balance)})`;
  }
  return formatMoney(currency, balance);
}

function drawCompanyHeader(doc: jsPDF, yStart: number, logoDataUrl: string | null): number {
  const company = STATEMENT_COMPANY;
  let y = yStart;

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, "PNG", MARGIN, y, LOGO_SIZE_MM, LOGO_SIZE_MM);
    } catch {
      /* fall through without placeholder box */
    }
  }

  const textX = MARGIN + LOGO_SIZE_MM + 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(14, 116, 144);
  doc.text(company.name, textX, y + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  let ly = y + 9;
  for (const line of company.addressLines) {
    doc.text(line, textX, ly);
    ly += 3.5;
  }
  const ids = [company.vat, company.brn].join("  ·  ");
  doc.text(ids, textX, ly);
  ly += 3.5;
  doc.text(company.telephone, textX, ly);
  ly += 3.5;
  doc.setFontSize(7.5);
  doc.text(company.emails.join("  ·  "), textX, ly, {
    maxWidth: PAGE_W - textX - MARGIN,
  });
  ly += 4;

  y = Math.max(y + LOGO_SIZE_MM, ly + 2);
  doc.setDrawColor(14, 116, 144);
  doc.setLineWidth(0.5);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  return y + 8;
}

function drawTitleBlock(doc: jsPDF, data: StatementOfAccountData, y: number): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text("Statement of Account", MARGIN, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);

  const metaRows: [string, string][] = [
    ["Statement Number", data.referenceNumber],
    ["Generated", formatDisplayDate(data.generatedAt.slice(0, 10))],
    ["Supplier", data.supplierName],
    [
      "Statement Period",
      `${formatDisplayDate(data.fromDate)} — ${formatDisplayDate(data.toDate)}`,
    ],
    ["Currency", data.currency],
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

  if (data.hasExcludedCurrencies) {
    y += 2;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(180, 83, 9);
    doc.text(
      `This statement is in ${data.currency}. Transactions in other currencies are excluded.`,
      MARGIN,
      y,
      { maxWidth: PAGE_W - MARGIN * 2 }
    );
    y += 6;
  }

  return y + 4;
}

function drawSummary(doc: jsPDF, data: StatementOfAccountData, y: number): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Account Summary", MARGIN, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);

  const closingLabel = isSupplierCreditBalance(data.closingBalance)
    ? "Supplier Credit / Amount in Supplier's Favour"
    : "Closing Balance / Amount Outstanding";

  const rows: [string, string][] = [
    ["Opening Balance", formatBalance(data.currency, data.openingBalance)],
    ["Total Invoices", formatMoney(data.currency, data.totalInvoices)],
    ["Total Credit Notes", formatMoney(data.currency, data.totalCreditNotes)],
    ["Total Gifts", formatMoney(data.currency, data.totalGifts)],
    ["Allocated Payments", formatMoney(data.currency, data.totalPayments)],
    [closingLabel, formatBalance(data.currency, data.closingBalance)],
  ];

  if (data.unallocatedPayments > 0) {
    rows.push([
      "Unallocated Supplier Payments",
      formatMoney(data.currency, data.unallocatedPayments),
    ]);
  }

  const labelMaxWidth = SUMMARY_VALUE_X - MARGIN - 5;

  for (const [label, value] of rows) {
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, MARGIN, y, { maxWidth: labelMaxWidth });
    doc.setFont("helvetica", "normal");
    doc.text(value, SUMMARY_VALUE_X, y);
    y += 5;
  }

  return y + 6;
}

type TableCol = { label: string; width: number; align: "left" | "right" };

const TABLE_COLS: TableCol[] = [
  { label: "Date", width: 22, align: "left" },
  { label: "Type", width: 26, align: "left" },
  { label: "Reference", width: 30, align: "left" },
  { label: "Debit", width: 28, align: "right" },
  { label: "Credit", width: 28, align: "right" },
  { label: "Balance", width: 30, align: "right" },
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

function drawTableRow(doc: jsPDF, line: StatementLine, currency: string, y: number): number {
  const isSummaryRow = line.kind === "opening" || line.kind === "closing";

  doc.setFont("helvetica", isSummaryRow ? "bold" : "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);

  const dateText =
    line.kind === "opening" || line.kind === "closing"
      ? ""
      : formatDisplayDate(line.date);
  const debitText = line.debit > 0 ? formatMoney(currency, line.debit) : "";
  const creditText = line.credit > 0 ? formatMoney(currency, line.credit) : "";

  const cells = [
    dateText,
    line.typeLabel,
    line.reference,
    debitText,
    creditText,
    formatBalance(currency, line.balance),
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

function drawFooter(doc: jsPDF, pageNum: number, totalPages: number): void {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "This statement of account is generated from supplier payment records and is for information purposes.",
    MARGIN,
    FOOTER_Y - 4,
    { maxWidth: PAGE_W - MARGIN * 2 - 30 }
  );
  doc.text(`Page ${pageNum} of ${totalPages}`, PAGE_W - MARGIN, FOOTER_Y, {
    align: "right",
  });
}

export async function buildStatementOfAccountPdfBlob(
  data: StatementOfAccountData
): Promise<Blob> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const logoDataUrl = await loadSeaboxxLogoDataUrl();

  const rowHeight = 5;
  let y = MARGIN;
  let pageNum = 1;

  y = drawCompanyHeader(doc, y, logoDataUrl);
  y = drawTitleBlock(doc, data, y);
  y = drawSummary(doc, data, y);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text("Transaction History", MARGIN, y);
  y += 6;
  y = drawTableHeader(doc, y);

  for (const line of data.lines) {
    if (y + rowHeight > FOOTER_Y - 12) {
      doc.addPage();
      pageNum += 1;
      y = MARGIN;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text("Transaction History (continued)", MARGIN, y);
      y += 6;
      y = drawTableHeader(doc, y);
    }
    y = drawTableRow(doc, line, data.currency, y);
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawFooter(doc, p, totalPages);
  }

  return doc.output("blob");
}

export function statementPdfFileName(referenceNumber: string): string {
  return `statement-${referenceNumber.replace(/[^a-zA-Z0-9-]/g, "_")}.pdf`;
}
