import { ref, getDownloadURL } from "firebase/storage";
import { awaitResumableUpload } from "../../utils/awaitResumableStorageUpload";
import { storage } from "../../firebase/firebaseConfig";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function buildDatedPath(
  root: string,
  supplierId: string,
  entityId: string,
  fileName: string
): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = pad2(now.getMonth() + 1);
  const day = pad2(now.getDate());
  return `${root}/${year}/${month}/${day}/${supplierId}/${entityId}/${fileName}`;
}

export function buildInvoiceDocumentStoragePath(
  supplierId: string,
  invoiceId: string
): string {
  return buildDatedPath(
    "supplier-payment/invoices",
    supplierId,
    invoiceId,
    "invoice.pdf"
  );
}

export function buildAdjustmentDocumentStoragePath(
  supplierId: string,
  adjustmentId: string
): string {
  return buildDatedPath(
    "supplier-payment/adjustments",
    supplierId,
    adjustmentId,
    "document.pdf"
  );
}

export function buildPaymentProofStoragePath(
  supplierId: string,
  paymentId: string,
  fileName: string
): string {
  return buildDatedPath(
    "supplier-payment/payments",
    supplierId,
    paymentId,
    fileName
  );
}

export function buildRemittanceStoragePath(
  supplierId: string,
  paymentId: string,
  remittanceId: string,
  fileName: string
): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = pad2(now.getMonth() + 1);
  const day = pad2(now.getDate());
  return `supplier-payment/remittances/${year}/${month}/${day}/${supplierId}/${paymentId}/${remittanceId}/${fileName}`;
}

export function buildStatementStoragePath(
  supplierId: string,
  statementId: string,
  fileName: string
): string {
  return buildDatedPath(
    "supplier-payment/statements",
    supplierId,
    statementId,
    fileName
  );
}

export async function uploadSupplierPaymentPdf(
  storagePath: string,
  pdfBlob: Blob
): Promise<{ filePath: string; fileUrl: string }> {
  return uploadSupplierPaymentFile(storagePath, pdfBlob, "application/pdf");
}

export async function uploadSupplierPaymentFile(
  storagePath: string,
  fileBlob: Blob,
  contentType: string
): Promise<{ filePath: string; fileUrl: string }> {
  const storageRef = ref(storage, storagePath);
  await awaitResumableUpload(storageRef, fileBlob, { contentType });
  const fileUrl = await getDownloadURL(storageRef);
  return { filePath: storageRef.fullPath, fileUrl };
}
