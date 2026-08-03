/**
 * Import history repository (ax_importHistory) — Sprint A4.
 */

import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../../../../firebase/firebaseConfig";
import type { ImportHistoryRecord } from "../../../models/import/ImportResult";
import { ANALYTICS_COLLECTIONS } from "../../collections";

export async function saveImportHistory(
  record: Omit<ImportHistoryRecord, "id">
): Promise<string> {
  const ref = await addDoc(
    collection(db, ANALYTICS_COLLECTIONS.importHistory),
    {
      ...record,
      createdAt: serverTimestamp(),
    }
  );
  return ref.id;
}

export async function listAnalyticsImportHistory(
  max = 50
): Promise<ImportHistoryRecord[]> {
  const snap = await getDocs(
    query(
      collection(db, ANALYTICS_COLLECTIONS.importHistory),
      orderBy("date", "desc"),
      limit(max)
    )
  );
  return snap.docs.map((d) => {
    const data = d.data() as Omit<ImportHistoryRecord, "id">;
    return { id: d.id, ...data };
  });
}

/**
 * Returns an existing completed history row for this file hash, if any.
 */
export async function findImportHistoryByFileHash(
  fileHash: string
): Promise<ImportHistoryRecord | null> {
  const hash = String(fileHash ?? "").trim();
  if (!hash) return null;
  const snap = await getDocs(
    query(
      collection(db, ANALYTICS_COLLECTIONS.importHistory),
      where("fileHash", "==", hash),
      limit(10)
    )
  );
  for (const d of snap.docs) {
    const data = d.data() as Omit<ImportHistoryRecord, "id">;
    if (data.status === "completed") {
      return { id: d.id, ...data };
    }
  }
  return null;
}
