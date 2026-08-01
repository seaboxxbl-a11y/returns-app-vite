/**
 * Thin Deliveries write adapters (Sprint B3).
 * Same Firestore writes as before — platform publish only AFTER success.
 * No calculations, assignment logic, signature embedding, or PDF generation.
 */

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  updateDoc,
  type DocumentData,
} from "firebase/firestore";
import { db } from "../../firebase/firebaseConfig";
import {
  publishDeliveryCreated,
  publishDeliveryCustomerSignature,
  publishDeliveryDeleted,
  publishDeliveryOpsSignature,
  publishDeliveryPdfGenerated,
  publishDeliveryUpdated,
  publishDriverAssignmentEvents,
  type DeliveryPublishMeta,
} from "../../platform/services/deliveriesPublisher";

export type DeliveryCollection =
  | "deliveries_v3"
  | "deliveries_v2"
  | "deliveries";

function metaFrom(
  collectionName: DeliveryCollection,
  docId: string,
  data: Record<string, unknown>,
  user?: string | null
): DeliveryPublishMeta {
  return {
    docId,
    collection: collectionName,
    invoice: typeof data.invoice === "string" ? data.invoice : null,
    client: typeof data.client === "string" ? data.client : null,
    customerName:
      typeof data.clientName === "string"
        ? data.clientName
        : typeof data.client === "string"
          ? data.client
          : null,
    region: typeof data.region === "string" ? data.region : null,
    status: typeof data.status === "string" ? data.status : null,
    user: user ?? null,
    driverId:
      typeof data.driverId === "string"
        ? data.driverId
        : typeof data.assignedTo === "string"
          ? data.assignedTo
          : null,
    driverName:
      typeof data.driverName === "string" ? data.driverName : null,
  };
}

/**
 * Create a delivery document. Publishes delivery.created (+ pdf.generated when fileUrl present).
 */
export async function createDeliveryDocument(
  collectionName: DeliveryCollection,
  payload: DocumentData,
  user?: string | null
): Promise<{ id: string }> {
  const docRef = await addDoc(collection(db, collectionName), payload);
  const data = payload as Record<string, unknown>;
  const meta = metaFrom(collectionName, docRef.id, data, user);

  try {
    publishDeliveryCreated(meta);
    if (typeof data.fileUrl === "string" && data.fileUrl.trim()) {
      publishDeliveryPdfGenerated(meta);
    }
  } catch {
    /* platform fan-out best-effort */
  }

  return { id: docRef.id };
}

export async function updateDeliveryDocument(
  collectionName: DeliveryCollection,
  id: string,
  patch: DocumentData,
  opts?: {
    user?: string | null;
    previous?: Record<string, unknown> | null;
    kind?:
      | "generic"
      | "ops_signature"
      | "customer_signature"
      | "driver_assign"
      | "driver_change"
      | "driver_remove";
  }
): Promise<void> {
  await updateDoc(doc(db, collectionName, id), patch);

  const previous = opts?.previous ?? {};
  const merged: Record<string, unknown> = { ...previous, ...patch };
  const meta = metaFrom(collectionName, id, merged, opts?.user);
  const kind = opts?.kind ?? "generic";

  try {
    if (kind === "ops_signature") {
      publishDeliveryOpsSignature(meta);
      return;
    }
    if (kind === "customer_signature") {
      publishDeliveryCustomerSignature(meta);
      return;
    }
    if (kind === "driver_assign") {
      publishDriverAssignmentEvents({ ...meta, kind: "assigned" });
      return;
    }
    if (kind === "driver_change") {
      publishDriverAssignmentEvents({
        ...meta,
        kind: "changed",
        previousDriverId:
          typeof previous.driverId === "string"
            ? previous.driverId
            : typeof previous.assignedTo === "string"
              ? previous.assignedTo
              : null,
        previousDriverName:
          typeof previous.driverName === "string"
            ? previous.driverName
            : null,
      });
      return;
    }
    if (kind === "driver_remove") {
      publishDriverAssignmentEvents({
        ...meta,
        kind: "removed",
        previousDriverId:
          typeof previous.driverId === "string"
            ? previous.driverId
            : typeof previous.assignedTo === "string"
              ? previous.assignedTo
              : null,
        previousDriverName:
          typeof previous.driverName === "string"
            ? previous.driverName
            : null,
      });
      return;
    }

    publishDeliveryUpdated({
      ...meta,
      oldStatus:
        typeof previous.status === "string" ? previous.status : null,
      newStatus: typeof patch.status === "string" ? patch.status : meta.status,
    });
  } catch {
    /* platform fan-out best-effort */
  }
}

export async function deleteDeliveryDocument(
  collectionName: DeliveryCollection,
  id: string,
  previous?: Record<string, unknown> | null,
  user?: string | null
): Promise<void> {
  await deleteDoc(doc(db, collectionName, id));
  try {
    publishDeliveryDeleted(
      metaFrom(collectionName, id, previous ?? {}, user)
    );
  } catch {
    /* platform fan-out best-effort */
  }
}
