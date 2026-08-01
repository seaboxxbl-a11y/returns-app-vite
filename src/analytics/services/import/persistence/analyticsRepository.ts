/**
 * Shared Analytics repository helpers (Sprint A4).
 */

import {
  collection,
  doc,
  getDocs,
  type DocumentData,
  type Firestore,
} from "firebase/firestore";
import { db } from "../../../firebase/firebaseConfig";
import type { BatchOp } from "./batchWriter";

export async function loadAllDocIds(
  collectionName: string,
  firestore: Firestore = db
): Promise<Set<string>> {
  const snap = await getDocs(collection(firestore, collectionName));
  return new Set(snap.docs.map((d) => d.id));
}

export async function loadAllDocs(
  collectionName: string,
  firestore: Firestore = db
): Promise<Map<string, DocumentData>> {
  const snap = await getDocs(collection(firestore, collectionName));
  const map = new Map<string, DocumentData>();
  snap.forEach((d) => map.set(d.id, d.data()));
  return map;
}

export function shallowChanged(
  existing: DocumentData | undefined,
  next: Record<string, unknown>,
  keys: string[]
): string[] {
  if (!existing) return keys;
  const changed: string[] = [];
  for (const k of keys) {
    const a = existing[k];
    const b = next[k];
    if (normalize(a) !== normalize(b)) changed.push(k);
  }
  return changed;
}

function normalize(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "number") return String(v);
  return String(v).trim();
}

export function setMergeOp(
  collectionName: string,
  id: string,
  data: Record<string, unknown>,
  firestore: Firestore = db
): BatchOp {
  return {
    type: "set",
    ref: doc(firestore, collectionName, id),
    data,
    merge: true,
  };
}
