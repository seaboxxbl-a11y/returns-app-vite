/**
 * Thin Payments write adapters (Sprint B2).
 * Same Firestore writes as before — platform publish only AFTER success.
 * No calculations, reconciliation, or receipt PDF generation.
 */

import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import {
  publishPaymentApprovedPlatformEvents,
  publishPaymentCreatedPlatformEvents,
  publishPaymentRejectedPlatformEvents,
  publishPaymentUpdatedPlatformEvent,
} from "../../platform/services/paymentsPublisher";

export type PaymentCreatePayload = {
  paymentId?: string;
  clientName?: string | null;
  paymentType?: string | null;
  amount?: number | string | null;
  chequeNumber?: string | null;
  status?: string | null;
  createdBy?: string | null;
  [key: string]: unknown;
};

/**
 * Create a payment document. Publishes platform events after successful write.
 */
export async function createPaymentDocument(
  payload: PaymentCreatePayload
): Promise<{ id: string }> {
  const docRef = await addDoc(collection(db, "payments"), {
    ...payload,
    createdAt: serverTimestamp(),
  });

  const amountNum =
    typeof payload.amount === "number"
      ? payload.amount
      : typeof payload.amount === "string" && payload.amount.trim() !== ""
        ? Number(payload.amount)
        : null;

  try {
    publishPaymentCreatedPlatformEvents({
      docId: docRef.id,
      paymentId:
        typeof payload.paymentId === "string" ? payload.paymentId : null,
      clientName:
        typeof payload.clientName === "string" ? payload.clientName : null,
      paymentType:
        typeof payload.paymentType === "string" ? payload.paymentType : null,
      amount:
        amountNum != null && Number.isFinite(amountNum) ? amountNum : null,
      chequeNumber:
        typeof payload.chequeNumber === "string" ? payload.chequeNumber : null,
      status: typeof payload.status === "string" ? payload.status : null,
      createdBy:
        typeof payload.createdBy === "string" ? payload.createdBy : null,
    });
  } catch {
    /* platform fan-out best-effort */
  }

  return { id: docRef.id };
}

export async function approvePaymentDocument(args: {
  id: string;
  paymentId?: string | null;
  clientName?: string | null;
  paymentType?: string | null;
  amount?: number | null;
  chequeNumber?: string | null;
  approvedBy: string;
}): Promise<void> {
  await updateDoc(doc(db, "payments", args.id), {
    status: "Approved",
    approvedBy: args.approvedBy,
    approvedAt: serverTimestamp(),
  });

  try {
    publishPaymentApprovedPlatformEvents({
      docId: args.id,
      paymentId: args.paymentId ?? null,
      clientName: args.clientName ?? null,
      paymentType: args.paymentType ?? null,
      amount: args.amount ?? null,
      chequeNumber: args.chequeNumber ?? null,
      approvedBy: args.approvedBy,
    });
  } catch {
    /* platform fan-out best-effort */
  }
}

export async function rejectPaymentDocument(args: {
  id: string;
  paymentId?: string | null;
  clientName?: string | null;
  paymentType?: string | null;
  chequeNumber?: string | null;
  rejectedBy: string;
}): Promise<void> {
  await updateDoc(doc(db, "payments", args.id), {
    status: "Rejected",
    rejectedBy: args.rejectedBy,
    rejectedAt: serverTimestamp(),
  });

  try {
    publishPaymentRejectedPlatformEvents({
      docId: args.id,
      paymentId: args.paymentId ?? null,
      clientName: args.clientName ?? null,
      paymentType: args.paymentType ?? null,
      chequeNumber: args.chequeNumber ?? null,
      rejectedBy: args.rejectedBy,
    });
  } catch {
    /* platform fan-out best-effort */
  }
}

export async function assignDriverToPaymentDocument(args: {
  id: string;
  paymentId?: string | null;
  clientName?: string | null;
  assignedTo: string;
  assignDriverId: string | null;
  user?: string | null;
}): Promise<void> {
  await updateDoc(doc(db, "payments", args.id), {
    assignedTo: args.assignedTo,
    assignDriverId: args.assignDriverId,
    status: "assigned",
  });

  try {
    publishPaymentUpdatedPlatformEvent({
      docId: args.id,
      paymentId: args.paymentId ?? null,
      clientName: args.clientName ?? null,
      user: args.user ?? null,
      summary: `Driver assigned · ${args.assignedTo}`,
      newStatus: "assigned",
      payload: { assignedTo: args.assignedTo },
    });
  } catch {
    /* platform fan-out best-effort */
  }
}

export async function markPaymentCollectedDocument(args: {
  id: string;
  paymentId?: string | null;
  clientName?: string | null;
  clientSignature: string;
  driverSignature: string;
  collectedBy: string;
}): Promise<void> {
  await updateDoc(doc(db, "payments", args.id), {
    clientSignature: args.clientSignature,
    driverSignature: args.driverSignature,
    status: "Collected",
    collectedBy: args.collectedBy,
    collectedAt: serverTimestamp(),
  });

  try {
    publishPaymentUpdatedPlatformEvent({
      docId: args.id,
      paymentId: args.paymentId ?? null,
      clientName: args.clientName ?? null,
      user: args.collectedBy,
      summary: `Payment collected · ${args.clientName || args.id}`,
      newStatus: "Collected",
    });
  } catch {
    /* platform fan-out best-effort */
  }
}
