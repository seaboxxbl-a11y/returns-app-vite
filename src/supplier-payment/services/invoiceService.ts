/**
 * Supplier Payment — sp_invoices persistence.
 */

import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type {
  InvoiceUrgency,
  SupplierInvoice,
  SupplierInvoiceFormValues,
  SupplierInvoiceWriteInput,
} from "../types/invoice";
import { normalizeInvoiceUrgency } from "./urgencyUtils";
import type { SupplierCurrency } from "../types/supplier";
import { SUPPLIER_CURRENCIES } from "../types/supplier";
import { calculateDueDateFromCreditTerms } from "./dueDateCalculator";
import { SUPPLIER_PAYMENT_COLLECTIONS } from "./collections";
import { supplierPaymentActorLabel } from "./actorUtils";
import {
  mapFirestoreTimestamp,
  optionalIsoDateField,
  optionalStringField,
  parsePositiveAmount,
} from "./firestoreUtils";

function invoicesCol() {
  return collection(db, SUPPLIER_PAYMENT_COLLECTIONS.invoices);
}

function parseCurrency(value: unknown): SupplierCurrency {
  const raw = typeof value === "string" ? value.toUpperCase().trim() : "";
  if ((SUPPLIER_CURRENCIES as readonly string[]).includes(raw)) {
    return raw as SupplierCurrency;
  }
  return "MUR";
}

function parseUrgency(value: unknown): InvoiceUrgency {
  return normalizeInvoiceUrgency(value);
}

function optionalCreditDays(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

export function mapSupplierInvoice(
  id: string,
  data: Record<string, unknown>
): SupplierInvoice {
  return {
    id,
    supplierId: typeof data.supplierId === "string" ? data.supplierId : "",
    supplierName:
      typeof data.supplierName === "string" ? data.supplierName : "Unknown supplier",
    invoiceNumber:
      typeof data.invoiceNumber === "string" ? data.invoiceNumber.trim() : "",
    purchaseOrderNumber: optionalStringField(data.purchaseOrderNumber),
    invoiceDate: optionalIsoDateField(data.invoiceDate) ?? "",
    amount: parsePositiveAmount(data.amount),
    currency: parseCurrency(data.currency),
    creditDays: optionalCreditDays(data.creditDays),
    calculationStartDate: optionalIsoDateField(data.calculationStartDate),
    calculatedDueDate: optionalIsoDateField(data.calculatedDueDate),
    dueDate: optionalIsoDateField(data.dueDate),
    urgency: parseUrgency(data.urgency),
    notes: optionalStringField(data.notes),
    documentFilePath: optionalStringField(data.documentFilePath),
    documentFileUrl: optionalStringField(data.documentFileUrl),
    status: "open",
    isActive: data.isActive !== false,
    createdAt: mapFirestoreTimestamp(data.createdAt),
    updatedAt: mapFirestoreTimestamp(data.updatedAt),
    createdBy:
      typeof data.createdBy === "string" && data.createdBy.trim()
        ? data.createdBy.trim()
        : "unknown",
    updatedBy:
      typeof data.updatedBy === "string" && data.updatedBy.trim()
        ? data.updatedBy.trim()
        : "unknown",
  };
}

function normalizeInvoiceInput(input: SupplierInvoiceWriteInput) {
  const calculatedDueDate =
    input.calculatedDueDate ??
    calculateDueDateFromCreditTerms(
      input.calculationStartDate ?? null,
      input.creditDays ?? null
    );

  return {
    supplierId: input.supplierId,
    supplierName: input.supplierName.trim(),
    invoiceNumber: input.invoiceNumber.trim(),
    purchaseOrderNumber: optionalStringField(input.purchaseOrderNumber ?? null),
    invoiceDate: input.invoiceDate,
    amount: parsePositiveAmount(input.amount),
    currency: input.currency,
    creditDays: optionalCreditDays(input.creditDays),
    calculationStartDate: optionalIsoDateField(input.calculationStartDate ?? null),
    calculatedDueDate: optionalIsoDateField(calculatedDueDate),
    dueDate: optionalIsoDateField(input.dueDate ?? null),
    urgency: input.urgency ?? 1,
    notes: optionalStringField(input.notes ?? null),
    status: "open" as const,
    isActive: input.isActive !== false,
    updatedBy: supplierPaymentActorLabel(),
  };
}

export function subscribeSupplierInvoices(
  supplierId: string,
  onData: (rows: SupplierInvoice[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(
    invoicesCol(),
    where("supplierId", "==", supplierId),
    orderBy("invoiceDate", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => mapSupplierInvoice(d.id, d.data() as Record<string, unknown>))
      );
    },
    (err) => onError(err.message || "Failed to load invoices.")
  );
}

export function subscribeAllInvoices(
  onData: (rows: SupplierInvoice[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(invoicesCol(), orderBy("invoiceDate", "desc"));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => mapSupplierInvoice(d.id, d.data() as Record<string, unknown>))
      );
    },
    (err) => onError(err.message || "Failed to load invoices.")
  );
}

export function subscribeInvoice(
  invoiceId: string,
  onData: (row: SupplierInvoice | null) => void,
  onError: (message: string) => void
): Unsubscribe {
  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.invoices, invoiceId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapSupplierInvoice(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => onError(err.message || "Failed to load invoice.")
  );
}

export async function createSupplierInvoice(
  input: SupplierInvoiceWriteInput
): Promise<string> {
  if (!input.invoiceNumber.trim()) throw new Error("Invoice number is required.");
  if (!input.invoiceDate) throw new Error("Invoice date is required.");
  if (parsePositiveAmount(input.amount) <= 0) throw new Error("Amount must be greater than zero.");

  const actor = supplierPaymentActorLabel();
  const payload = normalizeInvoiceInput(input);

  const ref = await addDoc(invoicesCol(), {
    ...payload,
    createdBy: actor,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    documentFilePath: null,
    documentFileUrl: null,
  });
  return ref.id;
}

export async function updateSupplierInvoice(
  invoiceId: string,
  input: SupplierInvoiceWriteInput
): Promise<void> {
  if (!input.invoiceNumber.trim()) throw new Error("Invoice number is required.");
  if (!input.invoiceDate) throw new Error("Invoice date is required.");
  if (parsePositiveAmount(input.amount) <= 0) throw new Error("Amount must be greater than zero.");

  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.invoices, invoiceId);
  const existing = await getDoc(ref);
  if (!existing.exists()) throw new Error("Invoice not found.");

  const existingData = existing.data() as Record<string, unknown>;
  if (existingData.supplierId !== input.supplierId) {
    throw new Error("Supplier cannot be changed for an existing invoice.");
  }

  const payload = normalizeInvoiceInput(input);
  await updateDoc(ref, {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

export async function updateSupplierInvoiceUrgency(
  invoiceId: string,
  urgency: InvoiceUrgency
): Promise<void> {
  const level = normalizeInvoiceUrgency(urgency);
  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.invoices, invoiceId);
  await updateDoc(ref, {
    urgency: level,
    updatedAt: serverTimestamp(),
    updatedBy: supplierPaymentActorLabel(),
  });
}

export async function updateSupplierInvoiceDocument(
  invoiceId: string,
  document: { filePath: string; fileUrl: string }
): Promise<void> {
  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.invoices, invoiceId);
  await updateDoc(ref, {
    documentFilePath: document.filePath,
    documentFileUrl: document.fileUrl,
    updatedAt: serverTimestamp(),
    updatedBy: supplierPaymentActorLabel(),
  });
}

export function invoiceToFormValues(invoice: SupplierInvoice): SupplierInvoiceFormValues {
  return {
    invoiceNumber: invoice.invoiceNumber,
    purchaseOrderNumber: invoice.purchaseOrderNumber ?? "",
    invoiceDate: invoice.invoiceDate,
    amount: String(invoice.amount),
    currency: invoice.currency,
    creditDays: invoice.creditDays != null ? String(invoice.creditDays) : "",
    calculationStartDate: invoice.calculationStartDate ?? "",
    calculatedDueDate: invoice.calculatedDueDate ?? "",
    dueDate: invoice.dueDate ?? "",
    urgency: invoice.urgency,
    notes: invoice.notes ?? "",
    isActive: invoice.isActive,
  };
}

export function formValuesToInvoiceWriteInput(
  supplierId: string,
  supplierName: string,
  values: SupplierInvoiceFormValues
): SupplierInvoiceWriteInput {
  const creditDaysRaw = values.creditDays.trim();
  const creditDays = creditDaysRaw === "" ? null : optionalCreditDays(Number(creditDaysRaw));

  const calculatedDueDate = calculateDueDateFromCreditTerms(
    values.calculationStartDate || null,
    creditDays
  );

  return {
    supplierId,
    supplierName,
    invoiceNumber: values.invoiceNumber,
    purchaseOrderNumber: values.purchaseOrderNumber,
    invoiceDate: values.invoiceDate,
    amount: parsePositiveAmount(Number(values.amount)),
    currency: values.currency,
    creditDays,
    calculationStartDate: values.calculationStartDate || null,
    calculatedDueDate: values.calculatedDueDate || calculatedDueDate,
    dueDate: values.dueDate || null,
    urgency: values.urgency,
    notes: values.notes,
    isActive: values.isActive,
  };
}

export function emptyInvoiceFormValues(
  defaultCurrency: SupplierCurrency,
  defaultCreditDays: number | null
): SupplierInvoiceFormValues {
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return {
    invoiceNumber: "",
    purchaseOrderNumber: "",
    invoiceDate: iso,
    amount: "",
    currency: defaultCurrency,
    creditDays: defaultCreditDays != null ? String(defaultCreditDays) : "",
    calculationStartDate: "",
    calculatedDueDate: "",
    dueDate: "",
    urgency: 1,
    notes: "",
    isActive: true,
  };
}
