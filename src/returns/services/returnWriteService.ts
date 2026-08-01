/**
 * Thin Returns write adapters (Sprint B4).
 * Same Firestore writes as before — platform publish only AFTER success.
 * No inventory calculations, status engines, signatures, PDFs, or offline sync.
 */

import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
  type DocumentData,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import {
  publishReturnAssigned,
  publishReturnCompleted,
  publishReturnCreated,
  publishReturnDriverChanged,
  publishReturnFailed,
  publishReturnSignature,
  publishReturnStarted,
  publishReturnUpdated,
  type ReturnPublishMeta,
} from "../../platform/services/returnsPublisher";

export type ReturnCreatePayload = {
  returnId?: string;
  clientName?: string | null;
  invoiceNumber?: string | null;
  status?: string | null;
  createdBy?: string | null;
  photos?: unknown;
  clientSignature?: string | null;
  [key: string]: unknown;
};

function metaFrom(
  docId: string,
  data: Record<string, unknown>,
  user?: string | null
): ReturnPublishMeta {
  const photos = data.photos;
  const photoCount = Array.isArray(photos) ? photos.length : null;
  return {
    docId,
    returnId: typeof data.returnId === "string" ? data.returnId : null,
    clientName: typeof data.clientName === "string" ? data.clientName : null,
    invoiceNumber:
      typeof data.invoiceNumber === "string" ? data.invoiceNumber : null,
    status: typeof data.status === "string" ? data.status : null,
    user: user ?? (typeof data.createdBy === "string" ? data.createdBy : null),
    driverId:
      typeof data.assignDriverId === "string"
        ? data.assignDriverId
        : typeof data.assignedTo === "string"
          ? data.assignedTo
          : null,
    driverName: typeof data.assignedTo === "string" ? data.assignedTo : null,
    photoCount,
    hasSignature:
      typeof data.clientSignature === "string" &&
      data.clientSignature.length > 0,
  };
}

/**
 * Create a return document. Publishes after successful write.
 */
export async function createReturnDocument(
  payload: ReturnCreatePayload
): Promise<{ id: string }> {
  const docRef = await addDoc(collection(db, "returns"), {
    ...payload,
    createdAt: serverTimestamp(),
  });
  try {
    publishReturnCreated(metaFrom(docRef.id, payload as Record<string, unknown>));
  } catch {
    /* platform fan-out best-effort */
  }
  return { id: docRef.id };
}

export type ReturnUpdateKind =
  | "generic"
  | "assign"
  | "collect"
  | "at_warehouse"
  | "approve"
  | "reject"
  | "undo";

/**
 * Update a return document. Publishes mapped events after successful write.
 */
export async function updateReturnDocument(
  id: string,
  patch: DocumentData,
  opts?: {
    previous?: Record<string, unknown> | null;
    user?: string | null;
    kind?: ReturnUpdateKind;
  }
): Promise<void> {
  await updateDoc(doc(db, "returns", id), patch);

  const previous = opts?.previous ?? {};
  const merged: Record<string, unknown> = { ...previous, ...patch };
  const meta = metaFrom(id, merged, opts?.user);
  const kind = opts?.kind ?? "generic";
  const oldStatus =
    typeof previous.status === "string" ? previous.status : null;
  const newStatus =
    typeof patch.status === "string" ? patch.status : meta.status;

  try {
    if (kind === "assign") {
      const prevDriver =
        typeof previous.assignedTo === "string" ? previous.assignedTo : null;
      const nextDriver =
        typeof patch.assignedTo === "string" ? patch.assignedTo : null;
      if (prevDriver && nextDriver && prevDriver !== nextDriver) {
        publishReturnDriverChanged({
          ...meta,
          previousDriverId: prevDriver,
          previousDriverName: prevDriver,
        });
      } else {
        publishReturnAssigned(meta);
      }
      if (newStatus === "Collected") {
        publishReturnStarted({ ...meta, status: newStatus });
      }
      return;
    }

    if (kind === "collect") {
      publishReturnSignature(meta);
      publishReturnStarted({ ...meta, status: newStatus });
      publishReturnUpdated({
        ...meta,
        oldStatus,
        newStatus,
        summary: `Return collected · ${meta.clientName || id}`,
      });
      return;
    }

    if (kind === "at_warehouse") {
      publishReturnStarted({ ...meta, status: newStatus });
      publishReturnUpdated({
        ...meta,
        oldStatus,
        newStatus,
        summary: `Return at warehouse · ${meta.clientName || id}`,
      });
      return;
    }

    if (kind === "approve") {
      publishReturnCompleted({ ...meta, status: newStatus });
      return;
    }

    if (kind === "reject") {
      publishReturnFailed({ ...meta, status: newStatus });
      return;
    }

    publishReturnUpdated({
      ...meta,
      oldStatus,
      newStatus,
    });
  } catch {
    /* platform fan-out best-effort */
  }
}
