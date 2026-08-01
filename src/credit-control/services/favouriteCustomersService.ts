/**
 * Favourite customers (Sprint 13).
 * Writes ONLY to cc_favouriteCustomers.
 *
 * Document id = ownerUid + "_" + ClientCode (owner-scoped; clientCode stored in body).
 */

import {
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  collection,
  where,
} from "firebase/firestore";
import { auth, db } from "../../firebase/firebaseConfig";
import { toSafeDocId } from "../utils/canalDeVentePersist";
import { CREDIT_CONTROL_COLLECTIONS } from "./collections";

export type FavouriteCustomer = {
  id: string;
  clientCode: string;
  ownerUid: string;
  createdAt: string;
};

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("You must be signed in to manage favourites.");
  return uid;
}

export function favouriteDocId(ownerUid: string, clientCode: string): string {
  return `${ownerUid}_${toSafeDocId(clientCode.trim())}`;
}

export async function listFavourites(): Promise<FavouriteCustomer[]> {
  const uid = requireUid();
  const snap = await getDocs(
    query(
      collection(db, CREDIT_CONTROL_COLLECTIONS.favouriteCustomers),
      where("ownerUid", "==", uid)
    )
  );
  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      clientCode:
        typeof data.clientCode === "string" ? data.clientCode.trim() : "",
      ownerUid: typeof data.ownerUid === "string" ? data.ownerUid : uid,
      createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
    };
  });
}

export async function addFavourite(clientCode: string): Promise<void> {
  const uid = requireUid();
  const code = clientCode.trim();
  if (!code) throw new Error("Client Code is required.");
  const id = favouriteDocId(uid, code);
  await setDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.favouriteCustomers, id), {
    clientCode: code,
    ownerUid: uid,
    createdAt: new Date().toISOString(),
  });
}

export async function removeFavourite(clientCode: string): Promise<void> {
  const uid = requireUid();
  const id = favouriteDocId(uid, clientCode.trim());
  await deleteDoc(doc(db, CREDIT_CONTROL_COLLECTIONS.favouriteCustomers, id));
}

export async function toggleFavourite(
  clientCode: string,
  currentlyFavourite: boolean
): Promise<void> {
  if (currentlyFavourite) await removeFavourite(clientCode);
  else await addFavourite(clientCode);
}
