/**
 * Global search index (Sprint 13) — read-only aggregation for productivity UX.
 * Does not modify accounting engines or write to invoice/customer collections.
 */

import { collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";

export type SearchResultKind =
  | "customer"
  | "invoice"
  | "promise"
  | "pending"
  | "note"
  | "reminder";

export type SearchResult = {
  id: string;
  kind: SearchResultKind;
  title: string;
  subtitle: string;
  clientCode: string;
  customerDocId: string;
  /** Relative navigation path inside Credit Control. */
  href: string;
};

export type SearchIndex = {
  customers: SearchResult[];
  invoices: SearchResult[];
  promises: SearchResult[];
  pending: SearchResult[];
  notes: SearchResult[];
  reminders: SearchResult[];
  builtAt: number;
};

function norm(s: string): string {
  return s.trim().toLowerCase();
}

function customerProfileHref(
  docId: string,
  tab?: string,
  invoice?: string
): string {
  const base = `/credit-control/customers/${encodeURIComponent(docId)}`;
  const params = new URLSearchParams();
  if (tab) params.set("tab", tab);
  if (invoice) params.set("invoice", invoice);
  const q = params.toString();
  return q ? `${base}?${q}` : base;
}

/**
 * Lazy-load a search index from existing CC collections (read-only).
 */
export async function buildSearchIndex(): Promise<SearchIndex> {
  const [custSnap, invSnap, promSnap, pendingSnap, actSnap, settingsSnap] =
    await Promise.all([
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.referenceCustomers)),
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.invoices)),
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.paymentPromises)),
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.pendingCustomers)),
      getDocs(collection(db, CREDIT_CONTROL_COLLECTIONS.collectionActivities)),
      getDocs(
        collection(db, CREDIT_CONTROL_COLLECTIONS.customerReminderSettings)
      ),
    ]);

  const customers: SearchResult[] = [];
  const codeToDocId = new Map<string, string>();

  for (const d of custSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const clientCode =
      typeof data.clientCode === "string" ? data.clientCode.trim() : d.id;
    const customerName =
      typeof data.customerName === "string" ? data.customerName : "";
    const brn = typeof data.brn === "string" ? data.brn : "";
    const vat =
      typeof data.vatNumber === "string"
        ? data.vatNumber
        : typeof data.vat === "string"
          ? data.vat
          : "";
    codeToDocId.set(clientCode, d.id);
    customers.push({
      id: `cust:${d.id}`,
      kind: "customer",
      title: customerName || clientCode,
      subtitle: [clientCode, brn && `BRN ${brn}`, vat && `VAT ${vat}`]
        .filter(Boolean)
        .join(" · "),
      clientCode,
      customerDocId: d.id,
      href: customerProfileHref(d.id),
    });
    // Store searchable extras in subtitle already; also push BRN/VAT as searchable via title+subtitle in query
    if (brn || vat) {
      customers[customers.length - 1]!.subtitle = [
        clientCode,
        brn ? `BRN ${brn}` : "",
        vat ? `VAT ${vat}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
    }
  }

  const invoices: SearchResult[] = [];
  for (const d of invSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const invoiceNumber =
      typeof data.invoiceNumber === "string" ? data.invoiceNumber : d.id;
    const clientCode =
      typeof data.clientCode === "string" ? data.clientCode.trim() : "";
    const customerName =
      typeof data.customerName === "string" ? data.customerName : "";
    const docId = codeToDocId.get(clientCode) || clientCode;
    if (!docId) continue;
    invoices.push({
      id: `inv:${invoiceNumber}`,
      kind: "invoice",
      title: invoiceNumber,
      subtitle: `${customerName || "—"} · ${clientCode || "—"}`,
      clientCode,
      customerDocId: docId,
      href: customerProfileHref(docId, "ledger", invoiceNumber),
    });
  }

  const promises: SearchResult[] = [];
  for (const d of promSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    if (data.deleted === true) continue;
    const clientCode =
      typeof data.customerCode === "string" ? data.customerCode.trim() : "";
    const customerName =
      typeof data.customerName === "string" ? data.customerName : "";
    const promiseDate =
      typeof data.promiseDate === "string" ? data.promiseDate : "";
    const amount =
      typeof data.promiseAmount === "number" ? data.promiseAmount : 0;
    const docId = codeToDocId.get(clientCode) || clientCode;
    if (!docId) continue;
    promises.push({
      id: `prom:${d.id}`,
      kind: "promise",
      title: `Promise ${promiseDate} · ${amount.toLocaleString()}`,
      subtitle: `${customerName} · ${clientCode}`,
      clientCode,
      customerDocId: docId,
      href: customerProfileHref(docId, "promises"),
    });
  }

  const pending: SearchResult[] = [];
  for (const d of pendingSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const st = typeof data.status === "string" ? data.status : "pending";
    if (st !== "pending" && st !== "Pending") continue;
    const customerName =
      typeof data.customerName === "string" ? data.customerName : "";
    pending.push({
      id: `pend:${d.id}`,
      kind: "pending",
      title: customerName || "Pending customer",
      subtitle: "Pending Customer",
      clientCode: "",
      customerDocId: "",
      href: `/credit-control/customers?status=${encodeURIComponent("Pending Customer")}`,
    });
  }

  const notes: SearchResult[] = [];
  for (const d of actSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    if (data.deleted === true) continue;
    const clientCode =
      typeof data.clientCode === "string" ? data.clientCode.trim() : "";
    const note = typeof data.note === "string" ? data.note : "";
    const activityType =
      typeof data.activityType === "string" ? data.activityType : "Note";
    const docId = codeToDocId.get(clientCode) || clientCode;
    if (!docId || !note) continue;
    notes.push({
      id: `note:${d.id}`,
      kind: "note",
      title: note.slice(0, 80) + (note.length > 80 ? "…" : ""),
      subtitle: `${activityType} · ${clientCode}`,
      clientCode,
      customerDocId: docId,
      href: customerProfileHref(docId, "timeline"),
    });
  }

  const reminders: SearchResult[] = [];
  for (const d of settingsSnap.docs) {
    const data = d.data() as Record<string, unknown>;
    const clientCode =
      typeof data.clientCode === "string" ? data.clientCode.trim() : d.id;
    const enabled = data.enabled !== false;
    if (!enabled) continue;
    const docId = codeToDocId.get(clientCode) || clientCode;
    if (!docId) continue;
    const beforeDue =
      typeof data.beforeDueDays === "number" ? data.beforeDueDays : 7;
    reminders.push({
      id: `rem:${clientCode}`,
      kind: "reminder",
      title: `Reminders · ${clientCode}`,
      subtitle: `Before due: ${beforeDue} days`,
      clientCode,
      customerDocId: docId,
      href: customerProfileHref(docId, "reminders"),
    });
  }

  return {
    customers,
    invoices,
    promises,
    pending,
    notes,
    reminders,
    builtAt: Date.now(),
  };
}

function matchesQuery(r: SearchResult, q: string): boolean {
  const hay = norm(`${r.title} ${r.subtitle} ${r.clientCode}`);
  return hay.includes(q);
}

export type GroupedSearchResults = {
  customers: SearchResult[];
  invoices: SearchResult[];
  promises: SearchResult[];
  pending: SearchResult[];
  notes: SearchResult[];
  reminders: SearchResult[];
  flat: SearchResult[];
};

const LIMIT_PER_GROUP = 8;

/**
 * Filter a memoized index. Pure — no Firestore.
 */
export function querySearchIndex(
  index: SearchIndex,
  query: string
): GroupedSearchResults {
  const q = norm(query);
  if (!q) {
    return {
      customers: [],
      invoices: [],
      promises: [],
      pending: [],
      notes: [],
      reminders: [],
      flat: [],
    };
  }

  const customers = index.customers
    .filter((r) => matchesQuery(r, q))
    .slice(0, LIMIT_PER_GROUP);
  const invoices = index.invoices
    .filter((r) => matchesQuery(r, q))
    .slice(0, LIMIT_PER_GROUP);
  const promises = index.promises
    .filter((r) => matchesQuery(r, q))
    .slice(0, LIMIT_PER_GROUP);
  const pending = index.pending
    .filter((r) => matchesQuery(r, q))
    .slice(0, LIMIT_PER_GROUP);
  const notes = index.notes
    .filter((r) => matchesQuery(r, q))
    .slice(0, LIMIT_PER_GROUP);
  const reminders = index.reminders
    .filter((r) => matchesQuery(r, q))
    .slice(0, LIMIT_PER_GROUP);

  const flat = [
    ...customers,
    ...invoices,
    ...promises,
    ...pending,
    ...notes,
    ...reminders,
  ];

  return { customers, invoices, promises, pending, notes, reminders, flat };
}
