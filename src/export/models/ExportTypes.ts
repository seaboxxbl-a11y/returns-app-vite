/**
 * Universal Export Engine — models (Sprint A10).
 */

export type ExportType =
  | "pdf"
  | "excel"
  | "csv"
  | "print"
  | "word"
  | "image";

export const ExportType = {
  PDF: "pdf" as const,
  EXCEL: "excel" as const,
  CSV: "csv" as const,
  PRINT: "print" as const,
  WORD: "word" as const,
  IMAGE: "image" as const,
};

export type ExportColumnFormat =
  | "text"
  | "number"
  | "currency"
  | "percent"
  | "date"
  | "integer";

export type ExportColumn = {
  id: string;
  label: string;
  format?: ExportColumnFormat;
  width?: number;
  align?: "left" | "center" | "right";
};

export type ExportRow = Record<string, string | number | boolean | null | undefined>;

export type ExportSheet = {
  name: string;
  columns: ExportColumn[];
  rows: ExportRow[];
  totals?: Record<string, number | string | null>;
};

export type ExportCompanyProfile = {
  name: string;
  addressLines?: string[];
  vat?: string;
  brn?: string;
  telephone?: string;
  website?: string;
  logoDataUrl?: string | null;
  email?: string;
};

export type ExportMeta = {
  title: string;
  subtitle?: string;
  generatedAt?: string;
  generatedBy?: string;
  periodLabel?: string;
  notes?: string;
  orientation?: "portrait" | "landscape" | "auto";
  showSummary?: boolean;
  showTotals?: boolean;
  showNotes?: boolean;
  showSignature?: boolean;
  showPhotos?: boolean;
  showPageNumbers?: boolean;
  templateId?: ExportTemplateId;
};

export type ExportSummaryItem = {
  label: string;
  value: string | number;
};

export type ExportSignatureBlock = {
  label: string;
  name?: string;
  role?: string;
};

export type ExportPhoto = {
  label?: string;
  dataUrl?: string | null;
  caption?: string;
};

export type ExportPaymentReceiptData = {
  receiptNumber: string;
  paymentDate: string;
  paymentMethod: string;
  collectedBy?: string;
  customerName: string;
  customerCode?: string;
  invoices?: Array<{ number: string; amount: number }>;
  creditNotes?: Array<{ number: string; amount: number }>;
  amountPaid: number;
  balance?: number;
  currency?: string;
  customerSignatureLabel?: string;
  driverSignatureLabel?: string;
  photos?: ExportPhoto[];
  qrPlaceholder?: boolean;
};

export type ExportTemplateId =
  | "statementOfAccount"
  | "customerLedger"
  | "salesReport"
  | "productReport"
  | "paymentReport"
  | "deliveryReport"
  | "returnReport"
  | "creditControlReport"
  | "executiveReport"
  | "comparisonReport"
  | "analyticsReport"
  | "insightsReport"
  | "paymentReceipt";

/**
 * Generic payload accepted by prepareExport().
 * Callers must supply already-prepared values — no calculations here.
 */
export type ExportRequest = {
  type: ExportType;
  meta: ExportMeta;
  company?: ExportCompanyProfile;
  sheets: ExportSheet[];
  summary?: ExportSummaryItem[];
  notes?: string;
  signatures?: ExportSignatureBlock[];
  photos?: ExportPhoto[];
  /** Optional specialised receipt payload (template only). */
  paymentReceipt?: ExportPaymentReceiptData;
  fileName?: string;
  /** When true, return blob/data without triggering download. */
  returnBlobOnly?: boolean;
};

export type ExportResult = {
  ok: boolean;
  type: ExportType;
  fileName: string;
  mimeType: string;
  blob?: Blob;
  /** Data URL for print / preview. */
  dataUrl?: string;
  /** HTML string used for print layout. */
  printHtml?: string;
  message?: string;
  unsupported?: boolean;
};
