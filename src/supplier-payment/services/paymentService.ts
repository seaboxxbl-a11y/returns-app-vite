/**
 * Supplier Payment — sp_payments and sp_allocations persistence.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type { SupplierCurrency } from "../types/supplier";
import { SUPPLIER_CURRENCIES } from "../types/supplier";
import type {
  PaidVia,
  PaymentAllocationInput,
  SupplierAllocation,
  SupplierPayment,
  SupplierPaymentStatus,
  SupplierPaymentWriteInput,
} from "../types/payment";
import { PAID_VIA_OPTIONS } from "../types/payment";
import { SUPPLIER_PAYMENT_COLLECTIONS } from "./collections";
import { supplierPaymentActorLabel } from "./actorUtils";
import {
  mapFirestoreTimestamp,
  optionalIsoDateField,
  optionalStringField,
  parsePositiveAmount,
} from "./firestoreUtils";
import { computeInvoicePaidTotal, roundMoney } from "./invoicePaymentStatus";
import { mapSupplierInvoice } from "./invoiceService";

function paymentsCol() {
  return collection(db, SUPPLIER_PAYMENT_COLLECTIONS.payments);
}

function allocationsCol() {
  return collection(db, SUPPLIER_PAYMENT_COLLECTIONS.allocations);
}

function parseCurrency(value: unknown): SupplierCurrency {
  const raw = typeof value === "string" ? value.toUpperCase().trim() : "";
  if ((SUPPLIER_CURRENCIES as readonly string[]).includes(raw)) {
    return raw as SupplierCurrency;
  }
  return "MUR";
}

function parsePaidVia(value: unknown): PaidVia {
  if (
    typeof value === "string" &&
    (PAID_VIA_OPTIONS as readonly string[]).includes(value)
  ) {
    return value as PaidVia;
  }
  return "Other";
}

function parsePaymentStatus(value: unknown): SupplierPaymentStatus {
  return value === "void" ? "void" : "active";
}

export function mapSupplierPayment(
  id: string,
  data: Record<string, unknown>
): SupplierPayment {
  return {
    id,
    supplierId: typeof data.supplierId === "string" ? data.supplierId : "",
    supplierName:
      typeof data.supplierName === "string"
        ? data.supplierName
        : "Unknown supplier",
    paymentDate: optionalIsoDateField(data.paymentDate) ?? "",
    amount: parsePositiveAmount(data.amount),
    currency: parseCurrency(data.currency),
    paidVia: parsePaidVia(data.paidVia),
    paymentReference: optionalStringField(data.paymentReference),
    notes: optionalStringField(data.notes),
    paymentProofFilePath: optionalStringField(data.paymentProofFilePath),
    paymentProofFileUrl: optionalStringField(data.paymentProofFileUrl),
    allocatedAmount: roundMoney(Number(data.allocatedAmount || 0)),
    status: parsePaymentStatus(data.status),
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

export function mapSupplierAllocation(
  id: string,
  data: Record<string, unknown>
): SupplierAllocation {
  return {
    id,
    paymentId: typeof data.paymentId === "string" ? data.paymentId : "",
    supplierId: typeof data.supplierId === "string" ? data.supplierId : "",
    invoiceId: typeof data.invoiceId === "string" ? data.invoiceId : "",
    amount: parsePositiveAmount(data.amount),
    currency: parseCurrency(data.currency),
    status: parsePaymentStatus(data.status),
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

export function subscribeSupplierPayments(
  supplierId: string,
  onData: (rows: SupplierPayment[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(
    paymentsCol(),
    where("supplierId", "==", supplierId),
    orderBy("paymentDate", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSupplierPayment(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load payments.")
  );
}

export function subscribeAllPayments(
  onData: (rows: SupplierPayment[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(paymentsCol(), orderBy("paymentDate", "desc"));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSupplierPayment(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load payments.")
  );
}

export function subscribeSupplierAllocations(
  supplierId: string,
  onData: (rows: SupplierAllocation[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(allocationsCol(), where("supplierId", "==", supplierId));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSupplierAllocation(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load allocations.")
  );
}

export function subscribeAllAllocations(
  onData: (rows: SupplierAllocation[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(allocationsCol());
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSupplierAllocation(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load allocations.")
  );
}

export function subscribePaymentAllocations(
  paymentId: string,
  onData: (rows: SupplierAllocation[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(allocationsCol(), where("paymentId", "==", paymentId));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSupplierAllocation(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load allocations.")
  );
}

export function subscribeInvoiceAllocations(
  invoiceId: string,
  onData: (rows: SupplierAllocation[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(allocationsCol(), where("invoiceId", "==", invoiceId));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSupplierAllocation(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load allocations.")
  );
}

export function subscribePayment(
  paymentId: string,
  onData: (row: SupplierPayment | null) => void,
  onError: (message: string) => void
): Unsubscribe {
  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.payments, paymentId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapSupplierPayment(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => onError(err.message || "Failed to load payment.")
  );
}

function normalizeAllocations(
  allocations: PaymentAllocationInput[]
): PaymentAllocationInput[] {
  const merged = new Map<string, number>();
  for (const row of allocations) {
    if (row.amount <= 0) continue;
    merged.set(
      row.invoiceId,
      roundMoney((merged.get(row.invoiceId) ?? 0) + row.amount)
    );
  }
  return Array.from(merged.entries()).map(([invoiceId, amount]) => ({
    invoiceId,
    amount,
  }));
}

export async function createPaymentWithAllocations(
  paymentInput: SupplierPaymentWriteInput,
  allocations: PaymentAllocationInput[]
): Promise<string> {
  const paymentAmount = parsePositiveAmount(paymentInput.amount);
  if (paymentAmount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }
  if (!paymentInput.paymentDate) throw new Error("Payment date is required.");

  const normalizedAllocations = normalizeAllocations(allocations);
  const allocationTotal = roundMoney(
    normalizedAllocations.reduce((sum, row) => sum + row.amount, 0)
  );

  if (allocationTotal - paymentAmount > 0.009) {
    throw new Error("Total allocation exceeds payment amount.");
  }

  const actor = supplierPaymentActorLabel();
  const paymentRef = doc(paymentsCol());

  const existingAllocSnap = await getDocs(
    query(
      allocationsCol(),
      where("supplierId", "==", paymentInput.supplierId),
      where("status", "==", "active")
    )
  );
  const existingAllocRefs = existingAllocSnap.docs.map((d) => d.ref);

  await runTransaction(db, async (tx) => {
    const existingAllocations = (
      await Promise.all(existingAllocRefs.map((ref) => tx.get(ref)))
    )
      .filter((snap) => snap.exists())
      .map((snap) =>
        mapSupplierAllocation(snap.id, snap.data() as Record<string, unknown>)
      );

    const invoiceSnaps = await Promise.all(
      normalizedAllocations.map((row) =>
        tx.get(doc(db, SUPPLIER_PAYMENT_COLLECTIONS.invoices, row.invoiceId))
      )
    );

    for (let i = 0; i < normalizedAllocations.length; i++) {
      const alloc = normalizedAllocations[i];
      const invoiceSnap = invoiceSnaps[i];
      if (!invoiceSnap.exists()) throw new Error("Invoice not found.");

      const invoice = mapSupplierInvoice(
        invoiceSnap.id,
        invoiceSnap.data() as Record<string, unknown>
      );

      if (!invoice.isActive) {
        throw new Error(`Invoice ${invoice.invoiceNumber} is not active.`);
      }
      if (invoice.supplierId !== paymentInput.supplierId) {
        throw new Error("Invoice belongs to a different supplier.");
      }
      if (invoice.currency !== paymentInput.currency) {
        throw new Error("Payment currency must match invoice currency.");
      }

      const alreadyPaid = computeInvoicePaidTotal(invoice.id, existingAllocations);
      const remaining = roundMoney(invoice.amount - alreadyPaid);
      if (alloc.amount - remaining > 0.009) {
        throw new Error(
          `Allocation exceeds remaining balance for invoice ${invoice.invoiceNumber}.`
        );
      }
    }

    tx.set(paymentRef, {
      supplierId: paymentInput.supplierId,
      supplierName: paymentInput.supplierName.trim(),
      paymentDate: paymentInput.paymentDate,
      amount: paymentAmount,
      currency: paymentInput.currency,
      paidVia: paymentInput.paidVia,
      paymentReference: optionalStringField(paymentInput.paymentReference ?? null),
      notes: optionalStringField(paymentInput.notes ?? null),
      paymentProofFilePath: null,
      paymentProofFileUrl: null,
      allocatedAmount: allocationTotal,
      status: "active",
      createdBy: actor,
      updatedBy: actor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const alloc of normalizedAllocations) {
      const allocationRef = doc(allocationsCol());
      tx.set(allocationRef, {
        paymentId: paymentRef.id,
        supplierId: paymentInput.supplierId,
        invoiceId: alloc.invoiceId,
        amount: alloc.amount,
        currency: paymentInput.currency,
        status: "active",
        createdBy: actor,
        updatedBy: actor,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  });

  return paymentRef.id;
}

export async function voidSupplierPayment(paymentId: string): Promise<void> {
  const actor = supplierPaymentActorLabel();

  const allocSnap = await getDocs(
    query(allocationsCol(), where("paymentId", "==", paymentId))
  );
  const allocRefs = allocSnap.docs.map((d) => d.ref);

  await runTransaction(db, async (tx) => {
    const paymentRef = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.payments, paymentId);
    const paymentSnap = await tx.get(paymentRef);
    if (!paymentSnap.exists()) throw new Error("Payment not found.");

    const payment = mapSupplierPayment(
      paymentSnap.id,
      paymentSnap.data() as Record<string, unknown>
    );
    if (payment.status === "void") return;

    tx.update(paymentRef, {
      status: "void",
      updatedBy: actor,
      updatedAt: serverTimestamp(),
    });

    for (const allocRef of allocRefs) {
      tx.update(allocRef, {
        status: "void",
        updatedBy: actor,
        updatedAt: serverTimestamp(),
      });
    }
  });
}

export async function updateSupplierPaymentProof(
  paymentId: string,
  proof: { filePath: string; fileUrl: string }
): Promise<void> {
  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.payments, paymentId);
  await updateDoc(ref, {
    paymentProofFilePath: proof.filePath,
    paymentProofFileUrl: proof.fileUrl,
    updatedAt: serverTimestamp(),
    updatedBy: supplierPaymentActorLabel(),
  });
}

export async function updateSupplierPaymentDetails(
  paymentId: string,
  patch: {
    paymentReference?: string | null;
    notes?: string | null;
    paidVia?: PaidVia;
  }
): Promise<void> {
  const ref = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.payments, paymentId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Payment not found.");

  const payment = mapSupplierPayment(snap.id, snap.data() as Record<string, unknown>);
  if (payment.status === "void") throw new Error("Cannot edit a voided payment.");

  await updateDoc(ref, {
    ...(patch.paymentReference !== undefined
      ? { paymentReference: optionalStringField(patch.paymentReference) }
      : {}),
    ...(patch.notes !== undefined ? { notes: optionalStringField(patch.notes) } : {}),
    ...(patch.paidVia !== undefined ? { paidVia: patch.paidVia } : {}),
    updatedAt: serverTimestamp(),
    updatedBy: supplierPaymentActorLabel(),
  });
}

export function emptyPaymentFormValues(
  defaultCurrency: SupplierCurrency
): import("../types/payment").SupplierPaymentFormValues {
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return {
    paymentDate: iso,
    amount: "",
    currency: defaultCurrency,
    paidVia: "AfrAsia IB",
    paymentReference: "",
    notes: "",
  };
}

export function buildOpenInvoiceAllocationRows(
  invoices: import("../types/invoice").SupplierInvoice[],
  allocations: SupplierAllocation[],
  paymentCurrency: SupplierCurrency
): import("../types/payment").PaymentAllocationRow[] {
  return invoices
    .filter(
      (invoice) =>
        invoice.isActive &&
        invoice.currency === paymentCurrency
    )
    .map((invoice) => {
      const alreadyPaid = computeInvoicePaidTotal(invoice.id, allocations);
      const remaining = roundMoney(Math.max(0, invoice.amount - alreadyPaid));
      return {
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        invoiceDate: invoice.invoiceDate,
        dueDate: invoice.dueDate,
        originalAmount: invoice.amount,
        alreadyPaid,
        remaining,
        currency: invoice.currency,
        amount: 0,
      };
    })
    .filter((row) => row.remaining > 0.009)
    .sort((a, b) => (a.dueDate ?? a.invoiceDate).localeCompare(b.dueDate ?? b.invoiceDate));
}
