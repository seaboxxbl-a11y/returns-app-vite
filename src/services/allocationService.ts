import {
  collection,
  doc,
  documentId,
  getDocs,
  increment,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import { publishCreditAllocationPlatformEvents } from "../platform/services/paymentsPublisher";
import { publishAccountingAllocationPlatformEvents } from "../platform/services/accountantPublisher";

export type AllocationInput = {
  invoiceId: string;
  paymentId: string;
  amount: number;
};

type InvoiceRecord = {
  id: string;
  amount: number;
  currency: string;
  allocatedAmount: number;
};

type PaymentRecord = {
  id: string;
  amount: number;
  currency: string;
  allocatedAmount: number;
};

const INVOICES_COLLECTION = "supplierLedgerInvoices";
const PAYMENTS_COLLECTION = "supplierLedgerPayments";
const ALLOCATIONS_COLLECTION = "supplierLedgerAllocations";

async function getInvoicesByIds(ids: string[]): Promise<InvoiceRecord[]> {
  if (ids.length === 0) return [];
  const uniqueIds = Array.from(new Set(ids));
  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += 10) {
    chunks.push(uniqueIds.slice(i, i + 10));
  }

  const snapshots = await Promise.all(
    chunks.map((chunk) =>
      getDocs(
        query(
          collection(db, INVOICES_COLLECTION),
          where(documentId(), "in", chunk)
        )
      )
    )
  );

  return snapshots.flatMap((snap) =>
    snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        amount: Number(data.amount || 0),
        currency: String(data.currency || ""),
        allocatedAmount: Number(data.allocatedAmount || 0),
      };
    })
  );
}

async function getPaymentsByIds(ids: string[]): Promise<PaymentRecord[]> {
  if (ids.length === 0) return [];
  const uniqueIds = Array.from(new Set(ids));
  const chunks: string[][] = [];
  for (let i = 0; i < uniqueIds.length; i += 10) {
    chunks.push(uniqueIds.slice(i, i + 10));
  }

  const snapshots = await Promise.all(
    chunks.map((chunk) =>
      getDocs(
        query(
          collection(db, PAYMENTS_COLLECTION),
          where(documentId(), "in", chunk)
        )
      )
    )
  );

  return snapshots.flatMap((snap) =>
    snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        amount: Number(data.amount ?? data.totalAmount ?? 0),
        currency: String(data.currency || ""),
        allocatedAmount: Number(data.allocatedAmount || 0),
      };
    })
  );
}

export async function saveAllocations(allocations: AllocationInput[]) {
  if (!allocations.length) throw new Error("No allocations provided");

  const merged = Object.values(
    allocations.reduce((acc, curr) => {
      const key = `${curr.invoiceId}_${curr.paymentId}`;
      if (!acc[key]) {
        acc[key] = { ...curr };
      } else {
        acc[key].amount += curr.amount;
      }
      return acc;
    }, {} as Record<string, AllocationInput>)
  );

  const invoices = await getInvoicesByIds(merged.map((a) => a.invoiceId));
  const payments = await getPaymentsByIds(merged.map((a) => a.paymentId));

  for (const alloc of merged) {
    const invoice = invoices.find((i) => i.id === alloc.invoiceId);
    const payment = payments.find((p) => p.id === alloc.paymentId);
    if (!invoice || !payment) throw new Error("Invalid invoice/payment");

    if (invoice.currency !== payment.currency) {
      throw new Error("Currency mismatch");
    }

    const remainingInvoice = invoice.amount - (invoice.allocatedAmount || 0);
    const remainingPayment = payment.amount - (payment.allocatedAmount || 0);

    if (alloc.amount <= 0) throw new Error("Invalid allocation amount");
    if (alloc.amount > remainingInvoice + 0.01) {
      throw new Error(`Invoice over-allocation: ${invoice.id}`);
    }
    if (alloc.amount > remainingPayment + 0.01) {
      throw new Error(`Payment over-allocation: ${payment.id}`);
    }
  }

  await runTransaction(db, async (tx) => {
    for (const alloc of merged) {
      const invoiceRef = doc(db, INVOICES_COLLECTION, alloc.invoiceId);
      const paymentRef = doc(db, PAYMENTS_COLLECTION, alloc.paymentId);
      const allocationRef = doc(collection(db, ALLOCATIONS_COLLECTION));

      const [invoiceSnap, paymentSnap] = await Promise.all([
        tx.get(invoiceRef),
        tx.get(paymentRef),
      ]);

      if (!invoiceSnap.exists() || !paymentSnap.exists()) {
        throw new Error("Invalid invoice/payment");
      }

      const invoiceData = invoiceSnap.data() as Record<string, unknown>;
      const paymentData = paymentSnap.data() as Record<string, unknown>;
      const invoiceCurrency = String(invoiceData.currency || "");
      const paymentCurrency = String(paymentData.currency || "");
      const invoiceAmount = Number(invoiceData.amount || 0);
      const paymentAmount = Number(paymentData.amount ?? paymentData.totalAmount ?? 0);
      const invoiceAllocated = Number(invoiceData.allocatedAmount || 0);
      const paymentAllocated = Number(paymentData.allocatedAmount || 0);

      if (invoiceCurrency !== paymentCurrency) throw new Error("Currency mismatch");
      if (alloc.amount <= 0) throw new Error("Invalid allocation amount");
      if (alloc.amount > invoiceAmount - invoiceAllocated + 0.01) {
        throw new Error(`Invoice over-allocation: ${alloc.invoiceId}`);
      }
      if (alloc.amount > paymentAmount - paymentAllocated + 0.01) {
        throw new Error(`Payment over-allocation: ${alloc.paymentId}`);
      }

      tx.set(allocationRef, {
        invoiceId: alloc.invoiceId,
        paymentId: alloc.paymentId,
        amount: Number(alloc.amount.toFixed(2)),
        createdAt: serverTimestamp(),
      });
      tx.update(invoiceRef, {
        allocatedAmount: increment(alloc.amount),
      });
      tx.update(paymentRef, {
        allocatedAmount: increment(alloc.amount),
      });
    }
  });

  try {
    publishCreditAllocationPlatformEvents(
      merged.map((a) => ({
        invoiceId: a.invoiceId,
        paymentId: a.paymentId,
        amount: a.amount,
      }))
    );
  } catch {
    /* platform fan-out best-effort */
  }

  try {
    publishAccountingAllocationPlatformEvents(
      merged.map((a) => ({
        invoiceId: a.invoiceId,
        paymentId: a.paymentId,
        amount: a.amount,
      }))
    );
  } catch {
    /* platform fan-out best-effort */
  }

  return { success: true as const };
}
