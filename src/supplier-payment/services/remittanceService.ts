/**
 * Supplier Payment — remittance advice persistence and generation.
 */

import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import type { SupplierAllocation, SupplierPayment } from "../types/payment";
import type { SupplierInvoice } from "../types/invoice";
import type { Supplier } from "../types/supplier";
import type { SupplierPaymentDocument } from "../types/remittance";
import { SUPPLIER_PAYMENT_COLLECTIONS } from "./collections";
import { supplierPaymentActorLabel } from "./actorUtils";
import {
  buildRemittanceStoragePath,
  uploadSupplierPaymentPdf,
} from "./documentUploadService";
import { mapFirestoreTimestamp } from "./firestoreUtils";
import { buildRemittanceAdviceData, canGenerateRemittance } from "./remittanceDataBuilder";
import {
  buildRemittanceAdvicePdfBlob,
  remittancePdfFileName,
} from "./remittancePdfBuilder";

const SEQUENCE_DOC = "remittance_advice";

function documentsCol() {
  return collection(db, SUPPLIER_PAYMENT_COLLECTIONS.documents);
}

export function mapSupplierPaymentDocument(
  id: string,
  data: Record<string, unknown>
): SupplierPaymentDocument {
  return {
    id,
    type: "remittance_advice",
    supplierId: typeof data.supplierId === "string" ? data.supplierId : "",
    supplierName:
      typeof data.supplierName === "string" ? data.supplierName : "Unknown supplier",
    paymentId: typeof data.paymentId === "string" ? data.paymentId : "",
    referenceNumber:
      typeof data.referenceNumber === "string" ? data.referenceNumber : "",
    filePath: typeof data.filePath === "string" ? data.filePath : "",
    fileUrl: typeof data.fileUrl === "string" ? data.fileUrl : "",
    generatedAt: mapFirestoreTimestamp(data.generatedAt) ?? "",
    createdBy:
      typeof data.createdBy === "string" && data.createdBy.trim()
        ? data.createdBy.trim()
        : "unknown",
  };
}

export async function allocateRemittanceReferenceNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const seqRef = doc(db, SUPPLIER_PAYMENT_COLLECTIONS.sequences, SEQUENCE_DOC);

  const next = await runTransaction(db, async (tx) => {
    const snap = await tx.get(seqRef);
    const data = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
    const storedYear = Number(data.year || 0);
    let lastNumber = Number(data.lastNumber || 0);

    if (storedYear !== year) {
      lastNumber = 0;
    }

    const newNumber = lastNumber + 1;
    tx.set(
      seqRef,
      {
        year,
        lastNumber: newNumber,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return newNumber;
  });

  return `RA-${year}-${String(next).padStart(6, "0")}`;
}

export function subscribeRemittanceDocuments(
  onData: (rows: SupplierPaymentDocument[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(
    documentsCol(),
    where("type", "==", "remittance_advice"),
    orderBy("generatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSupplierPaymentDocument(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load remittance documents.")
  );
}

export function subscribePaymentRemittances(
  paymentId: string,
  onData: (rows: SupplierPaymentDocument[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(
    documentsCol(),
    where("type", "==", "remittance_advice"),
    where("paymentId", "==", paymentId),
    orderBy("generatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSupplierPaymentDocument(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load remittance documents.")
  );
}

export async function generateAndSaveRemittanceAdvice(input: {
  supplier: Supplier;
  payment: SupplierPayment;
  paymentAllocations: SupplierAllocation[];
  invoices: SupplierInvoice[];
  allActiveAllocations: SupplierAllocation[];
}): Promise<SupplierPaymentDocument> {
  const { supplier, payment, paymentAllocations, invoices, allActiveAllocations } =
    input;

  if (!canGenerateRemittance(payment, paymentAllocations)) {
    throw new Error(
      "This payment has no invoice allocations and cannot generate a remittance advice yet."
    );
  }

  const referenceNumber = await allocateRemittanceReferenceNumber();
  const generatedAt = new Date().toISOString();
  const invoicesById = new Map(invoices.map((row) => [row.id, row]));

  const data = buildRemittanceAdviceData(
    referenceNumber,
    generatedAt,
    supplier,
    payment,
    paymentAllocations,
    invoicesById,
    allActiveAllocations
  );

  const pdfBlob = await buildRemittanceAdvicePdfBlob(data);
  const docRef = doc(documentsCol());
  const storagePath = buildRemittanceStoragePath(
    supplier.id,
    payment.id,
    docRef.id,
    remittancePdfFileName(referenceNumber)
  );

  const uploaded = await uploadSupplierPaymentPdf(storagePath, pdfBlob);
  const actor = supplierPaymentActorLabel();

  await setDoc(docRef, {
    type: "remittance_advice",
    supplierId: supplier.id,
    supplierName: supplier.name,
    paymentId: payment.id,
    referenceNumber,
    filePath: uploaded.filePath,
    fileUrl: uploaded.fileUrl,
    generatedAt: serverTimestamp(),
    createdBy: actor,
  });

  return {
    id: docRef.id,
    type: "remittance_advice",
    supplierId: supplier.id,
    supplierName: supplier.name,
    paymentId: payment.id,
    referenceNumber,
    filePath: uploaded.filePath,
    fileUrl: uploaded.fileUrl,
    generatedAt,
    createdBy: actor,
  };
}

export { canGenerateRemittance };
