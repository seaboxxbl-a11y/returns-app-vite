import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import { createPaymentDocument } from "../payments/services/paymentWriteService";

const RETURNS_KEY = "offlineReturns";
const PAYMENTS_KEY = "offlinePayments";

function readJsonArray(key: string): any[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const p = JSON.parse(raw);
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
}

function returnKey(item: any): string {
  return String(item?.offlineLocalId ?? item?.returnId ?? "");
}

function paymentKey(item: any): string {
  return String(item?.offlineLocalId ?? item?.paymentId ?? "");
}

/** Sync offline returns to Firestore; updates localStorage after each success. */
export async function syncOfflineReturnsQueueToFirestore(): Promise<void> {
  const snapshot = [...readJsonArray(RETURNS_KEY)];
  for (const item of snapshot) {
    const key = returnKey(item);
    const current = readJsonArray(RETURNS_KEY);
    if (!key || !current.some((x) => returnKey(x) === key)) continue;
    try {
      console.log("Attempting Firestore save...");
      const { offlineLocalId: _lid, ...rest } = item;
      const docRef = await addDoc(collection(db, "returns"), {
        ...rest,
        createdAt: serverTimestamp(),
      });
      console.log("Synced:", docRef.id);
      const next = readJsonArray(RETURNS_KEY).filter(
        (x) => returnKey(x) !== key
      );
      localStorage.setItem(RETURNS_KEY, JSON.stringify(next));
    } catch (err) {
      console.error("Sync failed:", key, err);
    }
  }
}

/** Sync offline payments to Firestore; updates localStorage after each success. */
export async function syncOfflinePaymentsQueueToFirestore(): Promise<void> {
  const snapshot = [...readJsonArray(PAYMENTS_KEY)];
  for (const item of snapshot) {
    const key = paymentKey(item);
    const current = readJsonArray(PAYMENTS_KEY);
    if (!key || !current.some((x) => paymentKey(x) === key)) continue;
    try {
      console.log("Attempting Firestore save...");
      const { offlineLocalId: _lid, ...rest } = item;
      const docRef = await createPaymentDocument(rest);
      console.log("Synced:", docRef.id);
      const next = readJsonArray(PAYMENTS_KEY).filter(
        (x) => paymentKey(x) !== key
      );
      localStorage.setItem(PAYMENTS_KEY, JSON.stringify(next));
    } catch (err) {
      console.error("Sync failed:", key, err);
    }
  }
}

export async function syncAllOfflineQueuesToFirestore(): Promise<void> {
  await syncOfflineReturnsQueueToFirestore();
  await syncOfflinePaymentsQueueToFirestore();
  window.dispatchEvent(new CustomEvent("seaboxx-offline-queues-updated"));
}

/** Items still waiting in local offline queues (returns + payments). */
export function offlineQueuesPendingCount(): number {
  return readJsonArray(RETURNS_KEY).length + readJsonArray(PAYMENTS_KEY).length;
}
