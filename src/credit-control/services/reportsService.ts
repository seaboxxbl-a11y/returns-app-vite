/**
 * Management Reports & Analytics (Sprint 12) — READ ONLY.
 *
 * Reads: cc_referenceCustomers, cc_invoices, cc_customerReminderSettings,
 *        cc_collectionActivities, cc_paymentPromises, cc_pendingCustomers.
 * Writes: NONE.
 */

import { collection, getDocs } from "firebase/firestore";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import * as XLSX from "xlsx";
import { db } from "../../firebase/firebaseConfig";
import type { CollectionActivityType } from "../types/collectionActivities";
import type { CustomerReminderSettings } from "../types/reminders";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";
import {
  displayPromiseStatus,
  mapPaymentPromise,
  type PaymentPromise,
} from "./paymentPromiseService";
import {
  computeReminders,
  getDefaultReminderSettings,
  loadAllReminderSettings,
} from "./reminderService";
import { mapCollectionActivity } from "./collectionActivityService";
import { publishAccountantReportGenerated } from "../../platform/services/accountantPublisher";

const DAY_MS = 86_400_000;

export type ReportsFilters = {
  dateFrom: string;
  dateTo: string;
  customerName: string;
  clientCode: string;
  outstandingOnly: boolean;
  criticalOnly: boolean;
  pendingCustomersOnly: boolean;
  brokenPromisesOnly: boolean;
};

export const DEFAULT_REPORTS_FILTERS: ReportsFilters = {
  dateFrom: "",
  dateTo: "",
  customerName: "",
  clientCode: "",
  outstandingOnly: true,
  criticalOnly: false,
  pendingCustomersOnly: false,
  brokenPromisesOnly: false,
};

export type AgeBucketKey =
  | "Current"
  | "1-30 Days"
  | "31-60 Days"
  | "61-90 Days"
  | "90+ Days";

export type AgeBucket = {
  key: AgeBucketKey;
  amount: number;
  invoiceCount: number;
};

export type OutstandingSummary = {
  totalOutstanding: number;
  outstandingCustomers: number;
  outstandingInvoices: number;
  averageOutstandingPerCustomer: number;
};

export type CriticalCustomerRow = {
  customerName: string;
  clientCode: string;
  outstanding: number;
  oldestInvoiceDate: string | null;
  invoiceCount: number;
};

export type PromiseSummary = {
  active: number;
  broken: number;
  fulfilled: number;
  cancelled: number;
  successPercent: number;
};

export type ReminderSummary = {
  customersWithReminderToday: number;
  threshold5: number;
  threshold7: number;
  threshold10: number;
  threshold15: number;
  thresholdCustom: number;
};

export type ActivitySummary = {
  phoneCalls: number;
  reminderSent: number;
  emailSent: number;
  meetings: number;
  paymentDiscussions: number;
  collectionNotes: number;
  other: number;
};

export type ReportsDataset = {
  outstandingSummary: OutstandingSummary;
  ageing: AgeBucket[];
  criticalCustomers: CriticalCustomerRow[];
  promiseSummary: PromiseSummary;
  reminderSummary: ReminderSummary;
  activitySummary: ActivitySummary;
  chartOutstandingByAge: Array<{ name: string; amount: number }>;
  chartPromiseStatus: Array<{ name: string; value: number }>;
  chartActivity: Array<{ name: string; count: number }>;
  chartTopCustomers: Array<{ name: string; amount: number }>;
  customerOptions: string[];
  clientCodeOptions: string[];
};

type RawCustomer = {
  clientCode: string;
  customerName: string;
};

type RawInvoice = {
  invoiceNumber: string;
  clientCode: string | null;
  customerName: string;
  amount: number;
  dueDate: string | null;
  invoiceDate: string | null;
  status: string;
};

function startOfDayMs(d: Date = new Date()): number {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

function parseDateMs(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function toDateKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function daysOverdue(dueMs: number, todayMs: number): number {
  if (dueMs >= todayMs) return 0;
  return Math.floor((todayMs - dueMs) / DAY_MS);
}

function ageBucket(days: number): AgeBucketKey {
  if (days <= 0) return "Current";
  if (days <= 30) return "1-30 Days";
  if (days <= 60) return "31-60 Days";
  if (days <= 90) return "61-90 Days";
  return "90+ Days";
}

/**
 * Single coordinated read of all report sources. Never writes.
 */
export async function loadReportsRaw() {
  const [custSnap, invSnap, pendingSnap, settingsMap, actSnap, promSnap] =
    await Promise.all([
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers)),
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.invoices)),
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers)),
      loadAllReminderSettings(),
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.collectionActivities)),
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.paymentPromises)),
    ]);

  const customers: RawCustomer[] = custSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      clientCode:
        typeof data.clientCode === "string" ? data.clientCode.trim() : d.id,
      customerName:
        typeof data.customerName === "string" ? data.customerName : "",
    };
  });

  const pendingNames = new Set<string>();
  for (const d of pendingSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const st = typeof data.status === "string" ? data.status : "pending";
    if (st !== "pending" && st !== "Pending") continue;
    if (typeof data.customerName === "string" && data.customerName.trim()) {
      pendingNames.add(data.customerName.trim().toLowerCase());
    }
  }

  const invoices: RawInvoice[] = invSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      invoiceNumber:
        typeof data.invoiceNumber === "string" ? data.invoiceNumber : d.id,
      clientCode:
        typeof data.clientCode === "string" && data.clientCode.trim()
          ? data.clientCode.trim()
          : null,
      customerName:
        typeof data.customerName === "string" ? data.customerName : "",
      amount:
        typeof data.amount === "number"
          ? data.amount
          : typeof data.outstandingAmount === "number"
            ? data.outstandingAmount
            : 0,
      dueDate:
        typeof data.dueDate === "string" || typeof data.dueDate === "number"
          ? String(data.dueDate)
          : null,
      invoiceDate:
        typeof data.invoiceDate === "string" ||
        typeof data.invoiceDate === "number"
          ? String(data.invoiceDate)
          : null,
      status: typeof data.status === "string" ? data.status : "Outstanding",
    };
  });

  const activities = actSnap.docs
    .map((d) => mapCollectionActivity(d.id, d.data() as Record<string, unknown>))
    .filter((a) => !a.deleted);

  const promises = promSnap.docs
    .map((d) => mapPaymentPromise(d.id, d.data() as Record<string, unknown>))
    .filter((p) => !p.deleted);

  return {
    customers,
    invoices,
    pendingNames,
    settingsMap,
    activities,
    promises,
  };
}

export type ReportsRaw = Awaited<ReturnType<typeof loadReportsRaw>>;

function invoiceInDateRange(
  inv: RawInvoice,
  filters: ReportsFilters
): boolean {
  if (!filters.dateFrom && !filters.dateTo) return true;
  const ms =
    parseDateMs(inv.dueDate) ?? parseDateMs(inv.invoiceDate) ?? null;
  if (ms == null) return false;
  const key = toDateKey(startOfDayMs(new Date(ms)));
  if (filters.dateFrom && key < filters.dateFrom) return false;
  if (filters.dateTo && key > filters.dateTo) return false;
  return true;
}

function activityInDateRange(
  createdAt: string,
  filters: ReportsFilters
): boolean {
  if (!filters.dateFrom && !filters.dateTo) return true;
  const key = createdAt.slice(0, 10);
  if (!key) return false;
  if (filters.dateFrom && key < filters.dateFrom) return false;
  if (filters.dateTo && key > filters.dateTo) return false;
  return true;
}

function promiseInDateRange(
  p: PaymentPromise,
  filters: ReportsFilters
): boolean {
  if (!filters.dateFrom && !filters.dateTo) return true;
  const key = p.promiseDate;
  if (filters.dateFrom && key < filters.dateFrom) return false;
  if (filters.dateTo && key > filters.dateTo) return false;
  return true;
}

/**
 * Pure computation over already-loaded raw data (memoizable).
 */
export function computeReportsDataset(
  raw: ReportsRaw,
  filters: ReportsFilters,
  now: Date = new Date()
): ReportsDataset {
  const todayMs = startOfDayMs(now);
  const customerByCode = new Map(
    raw.customers.map((c) => [c.clientCode.trim(), c] as const)
  );

  const brokenPromiseCodes = new Set(
    raw.promises
      .filter((p) => displayPromiseStatus(p, now) === "Broken")
      .map((p) => p.customerCode.trim())
      .filter(Boolean)
  );

  let invoices = raw.invoices.filter((inv) => {
    if (!invoiceInDateRange(inv, filters)) return false;
    const code = (inv.clientCode || "").trim();
    const ref = code ? customerByCode.get(code) : undefined;
    const name = (ref?.customerName || inv.customerName || "").trim();

    if (filters.outstandingOnly && inv.status !== "Outstanding") return false;
    if (filters.clientCode) {
      const q = filters.clientCode.trim().toLowerCase();
      if (!code.toLowerCase().includes(q)) return false;
    }
    if (filters.customerName) {
      const q = filters.customerName.trim().toLowerCase();
      if (!name.toLowerCase().includes(q)) return false;
    }
    if (filters.pendingCustomersOnly) {
      if (!raw.pendingNames.has(name.toLowerCase())) return false;
    }
    if (filters.brokenPromisesOnly) {
      if (!code || !brokenPromiseCodes.has(code)) return false;
    }
    if (filters.criticalOnly) {
      const dueMs = parseDateMs(inv.dueDate);
      if (dueMs == null) return false;
      if (daysOverdue(startOfDayMs(new Date(dueMs)), todayMs) < 90) {
        return false;
      }
    }
    return true;
  });

  // Outstanding summary
  const outstanding = invoices.filter((i) => i.status === "Outstanding");
  const byCustomer = new Map<string, number>();
  for (const inv of outstanding) {
    const code = (inv.clientCode || "").trim() || inv.customerName.toLowerCase();
    byCustomer.set(code, (byCustomer.get(code) || 0) + inv.amount);
  }
  const outstandingSummary: OutstandingSummary = {
    totalOutstanding: outstanding.reduce((s, i) => s + i.amount, 0),
    outstandingCustomers: byCustomer.size,
    outstandingInvoices: outstanding.length,
    averageOutstandingPerCustomer:
      byCustomer.size === 0
        ? 0
        : outstanding.reduce((s, i) => s + i.amount, 0) / byCustomer.size,
  };

  // Ageing
  const ageingMap: Record<AgeBucketKey, AgeBucket> = {
    Current: { key: "Current", amount: 0, invoiceCount: 0 },
    "1-30 Days": { key: "1-30 Days", amount: 0, invoiceCount: 0 },
    "31-60 Days": { key: "31-60 Days", amount: 0, invoiceCount: 0 },
    "61-90 Days": { key: "61-90 Days", amount: 0, invoiceCount: 0 },
    "90+ Days": { key: "90+ Days", amount: 0, invoiceCount: 0 },
  };
  for (const inv of outstanding) {
    const dueMs = parseDateMs(inv.dueDate);
    const days =
      dueMs == null
        ? 0
        : daysOverdue(startOfDayMs(new Date(dueMs)), todayMs);
    const key = ageBucket(days);
    ageingMap[key].amount += inv.amount;
    ageingMap[key].invoiceCount += 1;
  }
  const ageing = Object.values(ageingMap);

  // Critical top 20
  const criticalAgg = new Map<
    string,
    {
      customerName: string;
      clientCode: string;
      outstanding: number;
      oldestInvoiceDate: string | null;
      invoiceCount: number;
    }
  >();
  for (const inv of outstanding) {
    const code = (inv.clientCode || "").trim();
    const ref = code ? customerByCode.get(code) : undefined;
    const name = ref?.customerName || inv.customerName || "";
    const key = code || name.toLowerCase();
    if (!key) continue;
    let row = criticalAgg.get(key);
    if (!row) {
      row = {
        customerName: name,
        clientCode: code,
        outstanding: 0,
        oldestInvoiceDate: null,
        invoiceCount: 0,
      };
      criticalAgg.set(key, row);
    }
    row.outstanding += inv.amount;
    row.invoiceCount += 1;
    const invDate =
      (parseDateMs(inv.invoiceDate) != null
        ? toDateKey(startOfDayMs(new Date(parseDateMs(inv.invoiceDate)!)))
        : null) ||
      (parseDateMs(inv.dueDate) != null
        ? toDateKey(startOfDayMs(new Date(parseDateMs(inv.dueDate)!)))
        : null);
    if (
      invDate &&
      (!row.oldestInvoiceDate || invDate < row.oldestInvoiceDate)
    ) {
      row.oldestInvoiceDate = invDate;
    }
  }
  const criticalCustomers = [...criticalAgg.values()]
    .sort((a, b) => b.outstanding - a.outstanding)
    .slice(0, 20);

  // Promises
  let promises = raw.promises.filter((p) => promiseInDateRange(p, filters));
  if (filters.clientCode) {
    const q = filters.clientCode.trim().toLowerCase();
    promises = promises.filter((p) =>
      p.customerCode.toLowerCase().includes(q)
    );
  }
  if (filters.customerName) {
    const q = filters.customerName.trim().toLowerCase();
    promises = promises.filter((p) =>
      p.customerName.toLowerCase().includes(q)
    );
  }
  if (filters.brokenPromisesOnly) {
    promises = promises.filter(
      (p) => displayPromiseStatus(p, now) === "Broken"
    );
  }

  let active = 0;
  let broken = 0;
  let fulfilled = 0;
  let cancelled = 0;
  for (const p of promises) {
    const d = displayPromiseStatus(p, now);
    if (d === "Active") active += 1;
    else if (d === "Broken") broken += 1;
    else if (d === "Fulfilled") fulfilled += 1;
    else if (d === "Cancelled") cancelled += 1;
  }
  const closed = fulfilled + broken + cancelled;
  const promiseSummary: PromiseSummary = {
    active,
    broken,
    fulfilled,
    cancelled,
    successPercent:
      closed === 0 ? 0 : Math.round((fulfilled / closed) * 1000) / 10,
  };

  // Reminder summary — reuse Reminder Engine compute (no engine changes)
  const settingsMap = raw.settingsMap as Map<string, CustomerReminderSettings>;
  const filteredCodes = new Set(
    outstanding
      .map((i) => (i.clientCode || "").trim())
      .filter(Boolean)
  );

  const remindersToday = computeReminders({
    customers: raw.customers,
    invoices: raw.invoices.map((i) => ({
      invoiceNumber: i.invoiceNumber,
      clientCode: i.clientCode,
      customerName: i.customerName,
      amount: i.amount,
      dueDate: i.dueDate,
      status: i.status,
    })),
    settingsByClientCode: settingsMap,
    todayOnly: true,
    now,
  });

  const reminderTodayCodes = new Set(
    remindersToday
      .map((r) => r.clientCode)
      .filter((c) => !filteredCodes.size || filteredCodes.has(c) || !filters.outstandingOnly)
  );
  // Apply client/customer filters to reminder today count
  let customersWithReminderToday = 0;
  const seenRem = new Set<string>();
  for (const r of remindersToday) {
    if (seenRem.has(r.clientCode)) continue;
    if (filters.clientCode) {
      const q = filters.clientCode.trim().toLowerCase();
      if (!r.clientCode.toLowerCase().includes(q)) continue;
    }
    if (filters.customerName) {
      const q = filters.customerName.trim().toLowerCase();
      if (!r.customerName.toLowerCase().includes(q)) continue;
    }
    if (filters.outstandingOnly && filteredCodes.size && !filteredCodes.has(r.clientCode)) {
      continue;
    }
    seenRem.add(r.clientCode);
    customersWithReminderToday += 1;
  }
  void reminderTodayCodes;

  let threshold5 = 0;
  let threshold7 = 0;
  let threshold10 = 0;
  let threshold15 = 0;
  let thresholdCustom = 0;
  for (const c of raw.customers) {
    const code = c.clientCode.trim();
    if (!code) continue;
    if (filters.clientCode) {
      const q = filters.clientCode.trim().toLowerCase();
      if (!code.toLowerCase().includes(q)) continue;
    }
    if (filters.customerName) {
      const q = filters.customerName.trim().toLowerCase();
      if (!c.customerName.toLowerCase().includes(q)) continue;
    }
    const s = settingsMap.get(code) ?? getDefaultReminderSettings(code);
    const d = s.beforeDueDays;
    if (d === 5) threshold5 += 1;
    else if (d === 7) threshold7 += 1;
    else if (d === 10) threshold10 += 1;
    else if (d === 15) threshold15 += 1;
    else thresholdCustom += 1;
  }

  const reminderSummary: ReminderSummary = {
    customersWithReminderToday,
    threshold5,
    threshold7,
    threshold10,
    threshold15,
    thresholdCustom,
  };

  // Collection activity
  let activities = raw.activities.filter((a) =>
    activityInDateRange(a.createdAt, filters)
  );
  if (filters.clientCode) {
    const q = filters.clientCode.trim().toLowerCase();
    activities = activities.filter((a) =>
      a.clientCode.toLowerCase().includes(q)
    );
  }
  const countType = (t: CollectionActivityType | string) =>
    activities.filter((a) => a.activityType === t).length;

  const activitySummary: ActivitySummary = {
    phoneCalls: countType("Phone Call"),
    reminderSent: countType("Reminder Sent"),
    emailSent: countType("Email Sent"),
    meetings: countType("Meeting"),
    paymentDiscussions: countType("Payment Discussion"),
    collectionNotes: countType("Manual Note"),
    other: countType("Other"),
  };

  const chartOutstandingByAge = ageing.map((a) => ({
    name: a.key,
    amount: a.amount,
  }));
  const chartPromiseStatus = [
    { name: "Active", value: active },
    { name: "Broken", value: broken },
    { name: "Fulfilled", value: fulfilled },
    { name: "Cancelled", value: cancelled },
  ];
  const chartActivity = [
    { name: "Phone", count: activitySummary.phoneCalls },
    { name: "Reminder", count: activitySummary.reminderSent },
    { name: "Email", count: activitySummary.emailSent },
    { name: "Meeting", count: activitySummary.meetings },
    { name: "Payment Disc.", count: activitySummary.paymentDiscussions },
    { name: "Notes", count: activitySummary.collectionNotes },
    { name: "Other", count: activitySummary.other },
  ];
  const chartTopCustomers = criticalCustomers.slice(0, 10).map((c) => ({
    name: c.customerName || c.clientCode || "—",
    amount: c.outstanding,
  }));

  return {
    outstandingSummary,
    ageing,
    criticalCustomers,
    promiseSummary,
    reminderSummary,
    activitySummary,
    chartOutstandingByAge,
    chartPromiseStatus,
    chartActivity,
    chartTopCustomers,
    customerOptions: [
      ...new Set(raw.customers.map((c) => c.customerName).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b)),
    clientCodeOptions: [
      ...new Set(raw.customers.map((c) => c.clientCode).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b)),
  };
}

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Export current filtered report as CSV / Excel / PDF (client-side only). */
export function exportReports(
  dataset: ReportsDataset,
  format: "csv" | "excel" | "pdf"
): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const rows: string[][] = [
    ["Credit Control Management Report", stamp],
    [],
    ["Outstanding Summary"],
    ["Total Outstanding", formatMoney(dataset.outstandingSummary.totalOutstanding)],
    [
      "Outstanding Customers",
      String(dataset.outstandingSummary.outstandingCustomers),
    ],
    [
      "Outstanding Invoices",
      String(dataset.outstandingSummary.outstandingInvoices),
    ],
    [
      "Average Outstanding per Customer",
      formatMoney(dataset.outstandingSummary.averageOutstandingPerCustomer),
    ],
    [],
    ["Ageing Distribution"],
    ["Bucket", "Amount", "Invoice Count"],
    ...dataset.ageing.map((a) => [
      a.key,
      formatMoney(a.amount),
      String(a.invoiceCount),
    ]),
    [],
    ["Critical Customers (Top 20)"],
    ["Customer", "Client Code", "Outstanding", "Oldest Invoice", "Invoice Count"],
    ...dataset.criticalCustomers.map((c) => [
      c.customerName,
      c.clientCode,
      formatMoney(c.outstanding),
      c.oldestInvoiceDate || "",
      String(c.invoiceCount),
    ]),
    [],
    ["Broken Promise Summary"],
    ["Active", String(dataset.promiseSummary.active)],
    ["Broken", String(dataset.promiseSummary.broken)],
    ["Fulfilled", String(dataset.promiseSummary.fulfilled)],
    ["Cancelled", String(dataset.promiseSummary.cancelled)],
    ["Success %", String(dataset.promiseSummary.successPercent)],
    [],
    ["Reminder Summary"],
    [
      "Customers with Reminder Today",
      String(dataset.reminderSummary.customersWithReminderToday),
    ],
    ["Threshold 5", String(dataset.reminderSummary.threshold5)],
    ["Threshold 7", String(dataset.reminderSummary.threshold7)],
    ["Threshold 10", String(dataset.reminderSummary.threshold10)],
    ["Threshold 15", String(dataset.reminderSummary.threshold15)],
    ["Threshold Custom", String(dataset.reminderSummary.thresholdCustom)],
    [],
    ["Collection Activity"],
    ["Phone Calls", String(dataset.activitySummary.phoneCalls)],
    ["Reminder Sent", String(dataset.activitySummary.reminderSent)],
    ["Email Sent", String(dataset.activitySummary.emailSent)],
    ["Meetings", String(dataset.activitySummary.meetings)],
    ["Payment Discussions", String(dataset.activitySummary.paymentDiscussions)],
    ["Collection Notes", String(dataset.activitySummary.collectionNotes)],
    ["Other", String(dataset.activitySummary.other)],
  ];

  if (format === "csv") {
    const csv = rows
      .map((r) =>
        r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");
    const fileName = `credit-control-report-${stamp}.csv`;
    saveAs(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      fileName
    );
    try {
      publishAccountantReportGenerated({ format: "csv", fileName });
    } catch {
      /* platform fan-out best-effort */
    }
    return;
  }

  if (format === "excel") {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = [
      { wch: 36 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 16 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "CC Report");
    const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const fileName = `credit-control-report-${stamp}.xlsx`;
    saveAs(
      new Blob([buf], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
      fileName
    );
    try {
      publishAccountantReportGenerated({ format: "excel", fileName });
    } catch {
      /* platform fan-out best-effort */
    }
    return;
  }

  // PDF — professional title block
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  let y = 48;
  const line = (text: string, size = 10, bold = false) => {
    if (y > 780) {
      doc.addPage();
      y = 48;
    }
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.text(text, 40, y);
    y += size + 6;
  };
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 0, 595, 36, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Credit Control — Management Report", 40, 24);
  doc.setTextColor(0, 0, 0);
  y = 56;
  line(`Generated ${stamp}`, 10);
  y += 8;
  for (const r of rows) {
    if (r.length === 0) {
      y += 6;
      continue;
    }
    const isSection = r.length === 1;
    line(r.join("  ·  "), isSection ? 11 : 9, isSection);
  }
  const pdfName = `credit-control-report-${stamp}.pdf`;
  doc.save(pdfName);
  try {
    publishAccountantReportGenerated({ format: "pdf", fileName: pdfName });
  } catch {
    /* platform fan-out best-effort */
  }
}
