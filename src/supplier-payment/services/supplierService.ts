/**
 * Supplier Payment — sp_suppliers persistence.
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
  type Unsubscribe,
} from "firebase/firestore";
import type { Timestamp } from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type {
  Supplier,
  SupplierCurrency,
  SupplierFormValues,
  SupplierWriteInput,
} from "../types/supplier";
import { SUPPLIER_CURRENCIES } from "../types/supplier";
import { SUPPLIER_PAYMENT_COLLECTIONS } from "./collections";
import { supplierPaymentActorLabel } from "./actorUtils";

function suppliersCol() {
  return collection(db, SUPPLIER_PAYMENT_COLLECTIONS.suppliers);
}

function mapTimestamp(value: unknown): string | null {
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as Timestamp).toDate === "function"
  ) {
    return (value as Timestamp).toDate().toISOString();
  }
  if (typeof value === "string") return value;
  return null;
}

function parseCurrency(value: unknown): SupplierCurrency {
  const raw = typeof value === "string" ? value.toUpperCase().trim() : "";
  if ((SUPPLIER_CURRENCIES as readonly string[]).includes(raw)) {
    return raw as SupplierCurrency;
  }
  return "MUR";
}

function optionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function optionalNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

export function mapSupplier(id: string, data: Record<string, unknown>): Supplier {
  return {
    id,
    name: typeof data.name === "string" ? data.name.trim() : "Unnamed supplier",
    code: optionalString(data.code),
    country: optionalString(data.country),
    defaultCurrency: parseCurrency(data.defaultCurrency),
    defaultCreditDays: optionalNumber(data.defaultCreditDays),
    contactName: optionalString(data.contactName),
    email: optionalString(data.email),
    phone: optionalString(data.phone),
    notes: optionalString(data.notes),
    isActive: data.isActive !== false,
    createdAt: mapTimestamp(data.createdAt),
    updatedAt: mapTimestamp(data.updatedAt),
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

function normalizeWriteInput(input: SupplierWriteInput) {
  const actor = supplierPaymentActorLabel();
  return {
    name: input.name.trim(),
    code: optionalString(input.code ?? null),
    country: optionalString(input.country ?? null),
    defaultCurrency: input.defaultCurrency,
    defaultCreditDays: optionalNumber(input.defaultCreditDays),
    contactName: optionalString(input.contactName ?? null),
    email: optionalString(input.email ?? null),
    phone: optionalString(input.phone ?? null),
    notes: optionalString(input.notes ?? null),
    isActive: input.isActive !== false,
    updatedBy: actor,
  };
}

export function subscribeSuppliers(
  onData: (suppliers: Supplier[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(suppliersCol(), orderBy("name", "asc"));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapSupplier(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => {
      onError(err.message || "Failed to load suppliers.");
    }
  );
}

export function subscribeSupplier(
  supplierId: string,
  onData: (supplier: Supplier | null) => void,
  onError: (message: string) => void
): Unsubscribe {
  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.suppliers, supplierId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapSupplier(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      onError(err.message || "Failed to load supplier.");
    }
  );
}

export async function getSupplierById(supplierId: string): Promise<Supplier | null> {
  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.suppliers, supplierId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return mapSupplier(snap.id, snap.data() as Record<string, unknown>);
}

export async function createSupplier(input: SupplierWriteInput): Promise<string> {
  if (!input.name.trim()) {
    throw new Error("Supplier name is required.");
  }

  const actor = supplierPaymentActorLabel();
  const payload = normalizeWriteInput(input);

  const ref = await addDoc(suppliersCol(), {
    ...payload,
    createdBy: actor,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return ref.id;
}

export async function updateSupplier(
  supplierId: string,
  input: SupplierWriteInput
): Promise<void> {
  if (!input.name.trim()) {
    throw new Error("Supplier name is required.");
  }

  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.suppliers, supplierId);
  const existing = await getDoc(ref);
  if (!existing.exists()) {
    throw new Error("Supplier not found.");
  }

  const payload = normalizeWriteInput(input);
  await updateDoc(ref, {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

export function supplierToFormValues(supplier: Supplier): SupplierFormValues {
  return {
    name: supplier.name,
    code: supplier.code ?? "",
    country: supplier.country ?? "",
    defaultCurrency: supplier.defaultCurrency,
    defaultCreditDays:
      supplier.defaultCreditDays != null ? String(supplier.defaultCreditDays) : "",
    contactName: supplier.contactName ?? "",
    email: supplier.email ?? "",
    phone: supplier.phone ?? "",
    notes: supplier.notes ?? "",
    isActive: supplier.isActive,
  };
}

export function formValuesToWriteInput(values: SupplierFormValues): SupplierWriteInput {
  const creditDaysRaw = values.defaultCreditDays.trim();
  const defaultCreditDays =
    creditDaysRaw === "" ? null : optionalNumber(Number(creditDaysRaw));

  return {
    name: values.name,
    code: values.code,
    country: values.country,
    defaultCurrency: values.defaultCurrency,
    defaultCreditDays,
    contactName: values.contactName,
    email: values.email,
    phone: values.phone,
    notes: values.notes,
    isActive: values.isActive,
  };
}
