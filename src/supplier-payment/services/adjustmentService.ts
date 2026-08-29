/**
 * Supplier Payment — sp_adjustments persistence (credit notes & gifts).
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
  SupplierAdjustment,
  SupplierAdjustmentFormValues,
  SupplierAdjustmentType,
  SupplierAdjustmentWriteInput,
} from "../types/adjustment";
import type { SupplierCurrency } from "../types/supplier";
import { SUPPLIER_CURRENCIES } from "../types/supplier";
import { SUPPLIER_PAYMENT_COLLECTIONS } from "./collections";
import { supplierPaymentActorLabel } from "./actorUtils";
import {
  mapFirestoreTimestamp,
  optionalIsoDateField,
  optionalStringField,
  parsePositiveAmount,
} from "./firestoreUtils";

function adjustmentsCol() {
  return collection(db, SUPPLIER_PAYMENT_COLLECTIONS.adjustments);
}

function parseCurrency(value: unknown): SupplierCurrency {
  const raw = typeof value === "string" ? value.toUpperCase().trim() : "";
  if ((SUPPLIER_CURRENCIES as readonly string[]).includes(raw)) {
    return raw as SupplierCurrency;
  }
  return "MUR";
}

function parseAdjustmentType(value: unknown): SupplierAdjustmentType {
  return value === "gift" ? "gift" : "credit_note";
}

export function mapSupplierAdjustment(
  id: string,
  data: Record<string, unknown>
): SupplierAdjustment {
  return {
    id,
    supplierId: typeof data.supplierId === "string" ? data.supplierId : "",
    supplierName:
      typeof data.supplierName === "string" ? data.supplierName : "Unknown supplier",
    type: parseAdjustmentType(data.type),
    referenceNumber: optionalStringField(data.referenceNumber),
    date: optionalIsoDateField(data.date) ?? "",
    amount: parsePositiveAmount(data.amount),
    currency: parseCurrency(data.currency),
    notes: optionalStringField(data.notes),
    documentFilePath: optionalStringField(data.documentFilePath),
    documentFileUrl: optionalStringField(data.documentFileUrl),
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

function normalizeAdjustmentInput(input: SupplierAdjustmentWriteInput) {
  return {
    supplierId: input.supplierId,
    supplierName: input.supplierName.trim(),
    type: input.type,
    referenceNumber: optionalStringField(input.referenceNumber ?? null),
    date: input.date,
    amount: parsePositiveAmount(input.amount),
    currency: input.currency,
    notes: optionalStringField(input.notes ?? null),
    isActive: input.isActive !== false,
    updatedBy: supplierPaymentActorLabel(),
  };
}

export function subscribeSupplierAdjustments(
  supplierId: string,
  onData: (rows: SupplierAdjustment[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(
    adjustmentsCol(),
    where("supplierId", "==", supplierId),
    orderBy("date", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSupplierAdjustment(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load adjustments.")
  );
}

export async function createSupplierAdjustment(
  input: SupplierAdjustmentWriteInput
): Promise<string> {
  if (!input.date) throw new Error("Date is required.");
  if (parsePositiveAmount(input.amount) <= 0) {
    throw new Error("Amount must be greater than zero.");
  }
  if (input.type === "credit_note" && !optionalStringField(input.referenceNumber ?? null)) {
    throw new Error("Reference number is required for credit notes.");
  }

  const actor = supplierPaymentActorLabel();
  const payload = normalizeAdjustmentInput(input);

  const ref = await addDoc(adjustmentsCol(), {
    ...payload,
    createdBy: actor,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    documentFilePath: null,
    documentFileUrl: null,
  });
  return ref.id;
}

export async function updateSupplierAdjustment(
  adjustmentId: string,
  input: SupplierAdjustmentWriteInput
): Promise<void> {
  if (!input.date) throw new Error("Date is required.");
  if (parsePositiveAmount(input.amount) <= 0) {
    throw new Error("Amount must be greater than zero.");
  }

  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.adjustments, adjustmentId);
  const existing = await getDoc(ref);
  if (!existing.exists()) throw new Error("Adjustment not found.");

  const existingData = existing.data() as Record<string, unknown>;
  if (existingData.supplierId !== input.supplierId) {
    throw new Error("Supplier cannot be changed for an existing adjustment.");
  }
  if (existingData.type !== input.type) {
    throw new Error("Adjustment type cannot be changed.");
  }

  const payload = normalizeAdjustmentInput(input);
  await updateDoc(ref, {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

export async function updateSupplierAdjustmentDocument(
  adjustmentId: string,
  document: { filePath: string; fileUrl: string }
): Promise<void> {
  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.adjustments, adjustmentId);
  await updateDoc(ref, {
    documentFilePath: document.filePath,
    documentFileUrl: document.fileUrl,
    updatedAt: serverTimestamp(),
    updatedBy: supplierPaymentActorLabel(),
  });
}

export function adjustmentToFormValues(
  adjustment: SupplierAdjustment
): SupplierAdjustmentFormValues {
  return {
    referenceNumber: adjustment.referenceNumber ?? "",
    date: adjustment.date,
    amount: String(adjustment.amount),
    currency: adjustment.currency,
    notes: adjustment.notes ?? "",
    isActive: adjustment.isActive,
  };
}

export function formValuesToAdjustmentWriteInput(
  supplierId: string,
  supplierName: string,
  type: SupplierAdjustmentType,
  values: SupplierAdjustmentFormValues
): SupplierAdjustmentWriteInput {
  return {
    supplierId,
    supplierName,
    type,
    referenceNumber: values.referenceNumber,
    date: values.date,
    amount: parsePositiveAmount(Number(values.amount)),
    currency: values.currency,
    notes: values.notes,
    isActive: values.isActive,
  };
}

export function emptyAdjustmentFormValues(
  defaultCurrency: SupplierCurrency
): SupplierAdjustmentFormValues {
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return {
    referenceNumber: "",
    date: iso,
    amount: "",
    currency: defaultCurrency,
    notes: "",
    isActive: true,
  };
}
