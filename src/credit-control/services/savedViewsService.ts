/**
 * Saved Views service (Sprint 13) — UX productivity only.
 * Writes ONLY to cc_savedViews.
 */

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../../firebase/firebaseConfig";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";

export type SavedViewFilters = Record<string, unknown>;

export type SavedView = {
  id: string;
  name: string;
  ownerUid: string;
  filters: SavedViewFilters;
  sortOrder: string | null;
  columns: string[] | null;
  dateFrom: string | null;
  dateTo: string | null;
  dashboardEntry: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string | null;
};

function col() {
  return collection(db, CREDIT_CONTROL_COLLECTIONS.savedViews);
}

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You must be signed in to manage saved views.");
  return uid;
}

export function mapSavedView(
  id: string,
  data: Record<string, unknown>
): SavedView {
  return {
    id,
    name: typeof data.name === "string" ? data.name : "",
    ownerUid: typeof data.ownerUid === "string" ? data.ownerUid : "",
    filters:
      data.filters && typeof data.filters === "object"
        ? (data.filters as SavedViewFilters)
        : {},
    sortOrder: typeof data.sortOrder === "string" ? data.sortOrder : null,
    columns: Array.isArray(data.columns)
      ? data.columns.filter((c): c is string => typeof c === "string")
      : null,
    dateFrom: typeof data.dateFrom === "string" ? data.dateFrom : null,
    dateTo: typeof data.dateTo === "string" ? data.dateTo : null,
    dashboardEntry:
      typeof data.dashboardEntry === "string" ? data.dashboardEntry : null,
    isDefault: data.isDefault === true,
    createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : null,
  };
}

export async function listSavedViews(): Promise<SavedView[]> {
  const uid = requireUid();
  const snap = await getDocs(query(col(), where("ownerUid", "==", uid)));
  return snap.docs
    .map((d) => mapSavedView(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createSavedView(input: {
  name: string;
  filters: SavedViewFilters;
  sortOrder?: string | null;
  columns?: string[] | null;
  dateFrom?: string | null;
  dateTo?: string | null;
  dashboardEntry?: string | null;
  isDefault?: boolean;
}): Promise<SavedView> {
  const uid = requireUid();
  const name = input.name.trim();
  if (!name) throw new Error("View name is required.");

  const now = new Date().toISOString();
  const payload = {
    name,
    ownerUid: uid,
    filters: input.filters ?? {},
    sortOrder: input.sortOrder ?? null,
    columns: input.columns ?? null,
    dateFrom: input.dateFrom ?? null,
    dateTo: input.dateTo ?? null,
    dashboardEntry: input.dashboardEntry ?? null,
    isDefault: input.isDefault === true,
    createdAt: now,
    updatedAt: now,
  };

  if (payload.isDefault) {
    await clearDefaultFlags(uid);
  }

  const ref = await addDoc(col(), payload);
  return mapSavedView(ref.id, payload);
}

async function clearDefaultFlags(uid: string): Promise<void> {
  const views = await listSavedViewsForUid(uid);
  await Promise.all(
    views
      .filter((v) => v.isDefault)
      .map((v) =>
        updateDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.savedViews, v.id), {
          isDefault: false,
          updatedAt: new Date().toISOString(),
        })
      )
  );
}

async function listSavedViewsForUid(uid: string): Promise<SavedView[]> {
  const snap = await getDocs(query(col(), where("ownerUid", "==", uid)));
  return snap.docs.map((d) =>
    mapSavedView(d.id, d.data() as Record<string, unknown>)
  );
}

export async function setDefaultSavedView(id: string): Promise<void> {
  const uid = requireUid();
  await clearDefaultFlags(uid);
  await updateDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.savedViews, id), {
    isDefault: true,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteSavedView(id: string): Promise<void> {
  requireUid();
  await deleteDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.savedViews, id));
}

export async function getDefaultSavedView(): Promise<SavedView | null> {
  const views = await listSavedViews();
  return views.find((v) => v.isDefault) ?? null;
}
