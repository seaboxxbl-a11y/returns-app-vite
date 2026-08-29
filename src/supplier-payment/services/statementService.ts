/**
 * Supplier Payment — statement of account persistence and generation.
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
import type { Supplier } from "../types/supplier";
import type { BuildStatementInput, StatementDocumentRecord } from "../types/statement";
import { SUPPLIER_PAYMENT_COLLECTIONS } from "./collections";
import { supplierPaymentActorLabel } from "./actorUtils";
import {
  buildStatementStoragePath,
  uploadSupplierPaymentPdf,
} from "./documentUploadService";
import { mapFirestoreTimestamp } from "./firestoreUtils";
import {
  buildStatementOfAccountData,
  validateStatementDateRange,
} from "./statementDataBuilder";
import {
  buildStatementOfAccountPdfBlob,
  statementPdfFileName,
} from "./statementPdfBuilder";

const SEQUENCE_DOC = "statement_of_account";

function documentsCol() {
  return collection(db, SUPPLIER_PAYMENT_COLLECTIONS.documents);
}

export function mapStatementDocument(
  id: string,
  data: Record<string, unknown>
): StatementDocumentRecord {
  return {
    id,
    type: "statement_of_account",
    supplierId: typeof data.supplierId === "string" ? data.supplierId : "",
    supplierName:
      typeof data.supplierName === "string" ? data.supplierName : "Unknown supplier",
    referenceNumber:
      typeof data.referenceNumber === "string" ? data.referenceNumber : "",
    fromDate: typeof data.fromDate === "string" ? data.fromDate : "",
    toDate: typeof data.toDate === "string" ? data.toDate : "",
    currency: typeof data.currency === "string" ? data.currency : "",
    filePath: typeof data.filePath === "string" ? data.filePath : "",
    fileUrl: typeof data.fileUrl === "string" ? data.fileUrl : "",
    generatedAt: mapFirestoreTimestamp(data.generatedAt) ?? "",
    createdBy:
      typeof data.createdBy === "string" && data.createdBy.trim()
        ? data.createdBy.trim()
        : "unknown",
  };
}

export async function allocateStatementReferenceNumber(): Promise<string> {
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

  return `SOA-${year}-${String(next).padStart(6, "0")}`;
}

export function subscribeStatementDocuments(
  onData: (rows: StatementDocumentRecord[]) => void,
  onError: (message: string) => void
): Unsubscribe {
  const q = query(
    documentsCol(),
    where("type", "==", "statement_of_account"),
    orderBy("generatedAt", "desc")
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapStatementDocument(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => onError(err.message || "Failed to load statement documents.")
  );
}

export async function generateAndSaveStatementOfAccount(input: {
  supplier: Supplier;
  fromDate: string;
  toDate: string;
  currency: string;
  invoices: BuildStatementInput["invoices"];
  adjustments: BuildStatementInput["adjustments"];
  payments: BuildStatementInput["payments"];
  allocations: BuildStatementInput["allocations"];
}): Promise<StatementDocumentRecord> {
  const dateError = validateStatementDateRange(input.fromDate, input.toDate);
  if (dateError) {
    throw new Error(dateError);
  }

  const referenceNumber = await allocateStatementReferenceNumber();
  const generatedAt = new Date().toISOString();

  const data = buildStatementOfAccountData(referenceNumber, generatedAt, input);

  const pdfBlob = await buildStatementOfAccountPdfBlob(data);
  const docRef = doc(documentsCol());
  const storagePath = buildStatementStoragePath(
    input.supplier.id,
    docRef.id,
    statementPdfFileName(referenceNumber)
  );

  const uploaded = await uploadSupplierPaymentPdf(storagePath, pdfBlob);
  const actor = supplierPaymentActorLabel();

  await setDoc(docRef, {
    type: "statement_of_account",
    supplierId: input.supplier.id,
    supplierName: input.supplier.name,
    referenceNumber,
    fromDate: input.fromDate,
    toDate: input.toDate,
    currency: input.currency,
    filePath: uploaded.filePath,
    fileUrl: uploaded.fileUrl,
    generatedAt: serverTimestamp(),
    createdBy: actor,
  });

  return {
    id: docRef.id,
    type: "statement_of_account",
    supplierId: input.supplier.id,
    supplierName: input.supplier.name,
    referenceNumber,
    fromDate: input.fromDate,
    toDate: input.toDate,
    currency: input.currency,
    filePath: uploaded.filePath,
    fileUrl: uploaded.fileUrl,
    generatedAt,
    createdBy: actor,
  };
}

export { buildStatementOfAccountData, validateStatementDateRange };
