/**
 * Payment receipt template helpers (Sprint A10).
 * Structure only — does not touch Payments module.
 */

import type {
  ExportColumn,
  ExportPaymentReceiptData,
  ExportRequest,
  ExportSheet,
  ExportSummaryItem,
} from "../models/ExportTypes";
import { DEFAULT_SEABOXX_COMPANY } from "../utils/companyDefaults";

const RECEIPT_COLUMNS: ExportColumn[] = [
  { id: "type", label: "Type", format: "text", width: 14 },
  { id: "number", label: "Document", format: "text", width: 18 },
  { id: "amount", label: "Amount", format: "currency", width: 16, align: "right" },
];

export function buildPaymentReceiptSheets(
  receipt: ExportPaymentReceiptData
): ExportSheet[] {
  const rows = [
    ...(receipt.invoices ?? []).map((inv) => ({
      type: "Invoice",
      number: inv.number,
      amount: inv.amount,
    })),
    ...(receipt.creditNotes ?? []).map((cn) => ({
      type: "Credit Note",
      number: cn.number,
      amount: cn.amount,
    })),
  ];

  return [
    {
      name: "Receipt",
      columns: RECEIPT_COLUMNS,
      rows,
      totals: {
        amount: receipt.amountPaid,
      },
    },
  ];
}

export function buildPaymentReceiptSummary(
  receipt: ExportPaymentReceiptData
): ExportSummaryItem[] {
  return [
    { label: "Receipt Number", value: receipt.receiptNumber },
    { label: "Payment Date", value: receipt.paymentDate },
    { label: "Payment Method", value: receipt.paymentMethod },
    { label: "Collected By", value: receipt.collectedBy ?? "—" },
    { label: "Customer", value: receipt.customerName },
    {
      label: "Amount Paid",
      value: receipt.amountPaid,
    },
    {
      label: "Balance",
      value: receipt.balance ?? 0,
    },
  ];
}

/**
 * Build a complete ExportRequest for a payment receipt template.
 * Callers supply prepared amounts — no calculation here.
 */
export function createPaymentReceiptExportRequest(
  receipt: ExportPaymentReceiptData,
  type: ExportRequest["type"] = "pdf"
): ExportRequest {
  return {
    type,
    meta: {
      title: "Payment Receipt",
      subtitle: `Receipt ${receipt.receiptNumber}`,
      templateId: "paymentReceipt",
      orientation: "portrait",
      showSummary: true,
      showTotals: true,
      showNotes: true,
      showSignature: true,
      showPhotos: true,
      showPageNumbers: true,
    },
    company: { ...DEFAULT_SEABOXX_COMPANY },
    sheets: buildPaymentReceiptSheets(receipt),
    summary: buildPaymentReceiptSummary(receipt),
    signatures: [
      {
        label: receipt.customerSignatureLabel ?? "Customer Signature",
        name: receipt.customerName,
      },
      {
        label: receipt.driverSignatureLabel ?? "Driver Signature",
        name: receipt.collectedBy,
        role: "Collector",
      },
    ],
    photos: receipt.photos ?? [],
    paymentReceipt: receipt,
    notes: receipt.qrPlaceholder
      ? "QR Code: [placeholder for future verification]"
      : undefined,
    fileName: `Payment_Receipt_${receipt.receiptNumber}`,
  };
}
