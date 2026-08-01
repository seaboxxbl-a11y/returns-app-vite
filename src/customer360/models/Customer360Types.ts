/**
 * Customer 360° models (Sprint A14).
 * Aggregate view only — values are prepared by upstream services/adapters.
 */

export type CustomerAccountStatus =
  | "active"
  | "onHold"
  | "overLimit"
  | "inactive"
  | "prospect";

export type CustomerProfile = {
  customerId: string;
  customerCode: string;
  customerName: string;
  salesRepresentative: string;
  creditLimit: number;
  outstandingBalance: number;
  accountStatus: CustomerAccountStatus;
  email?: string;
  phone?: string;
  contactName?: string;
  deliveryAddress?: string[];
  billingAddress?: string[];
};

export type CustomerFinancialKpis = {
  totalSales: number;
  outstanding: number;
  overdue: number;
  paymentsReceived: number;
  averagePaymentDelayDays: number;
  creditUtilizationPercent: number;
  currency?: string;
};

export type CustomerInvoiceRow = {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  amount: number;
  balance: number;
  status: string;
};

export type CustomerPaymentRow = {
  paymentId: string;
  receiptNumber: string;
  method: string;
  amount: number;
  collector: string;
  paymentDate: string;
  receiptPdfAvailable: boolean;
};

export type CustomerDeliveryRow = {
  deliveryNumber: string;
  invoiceNumber: string;
  driver: string;
  date: string;
  status: string;
  signedPod: boolean;
  photoCount: number;
};

export type CustomerReturnRow = {
  reference: string;
  reason: string;
  status: string;
  date: string;
  resolution: string;
};

export type CustomerAnalyticsSummary = {
  monthlyPurchases: Array<{ month: string; amount: number }>;
  salesTrendLabel: string;
  averageOrderValue: number;
  topProducts: Array<{ name: string; amount: number }>;
  purchaseFrequencyLabel: string;
  usingDemoData?: boolean;
};

export type CustomerDocumentRow = {
  id: string;
  name: string;
  kind:
    | "statement"
    | "receipt"
    | "invoice"
    | "deliveryNote"
    | "signedPod"
    | "creditNote"
    | "report";
  date: string;
  href?: string;
};

export type CustomerTimelineRow = {
  id: string;
  timestamp: string;
  module: string;
  action: string;
  summary: string;
  user: string;
};

export type CustomerNotificationRow = {
  id: string;
  type: string;
  title: string;
  body: string;
  status: string;
  createdAt: string;
  critical: boolean;
};

export type CustomerAiSummary = {
  /** Prepared text from Insights-style output only — no AI call. */
  paragraphs: string[];
  averagePaymentDelayLabel: string;
  purchaseTrendLabel: string;
  riskLevel: "low" | "medium" | "high";
  topCategories: string[];
  source: "insights-display" | "prepared";
};

export type Customer360Bundle = {
  customerId: string;
  profile: CustomerProfile;
  financial: CustomerFinancialKpis;
  invoices: CustomerInvoiceRow[];
  payments: CustomerPaymentRow[];
  deliveries: CustomerDeliveryRow[];
  returns: CustomerReturnRow[];
  analytics: CustomerAnalyticsSummary;
  documents: CustomerDocumentRow[];
  timeline: CustomerTimelineRow[];
  notifications: CustomerNotificationRow[];
  aiSummary: CustomerAiSummary;
  loadedAt: string;
  usingDemoData: boolean;
};

export type Customer360ListItem = {
  customerId: string;
  customerCode: string;
  customerName: string;
  outstandingBalance: number;
  accountStatus: CustomerAccountStatus;
};

/** Future Firestore / REST / offline adapters. */
export type Customer360DataAdapter = {
  listCustomers(): Customer360ListItem[] | Promise<Customer360ListItem[]>;
  getBundle(customerId: string): Customer360Bundle | Promise<Customer360Bundle>;
};
