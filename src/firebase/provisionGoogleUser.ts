import type { User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebaseConfig";

/**
 * Ensures a `users/{uid}` document exists after Google sign-in.
 * If another user doc already uses the same email (different doc id), merges into `users/{uid}` and removes duplicates.
 */
export async function ensureSeaboxxGoogleUser(user: User): Promise<void> {
  const uid = user.uid;
  const emailNorm = user.email?.toLowerCase().trim() ?? "";
  if (!emailNorm) {
    throw new Error("This Google account has no email address.");
  }

  const userRef = doc(db, "users", uid);
  const atUid = await getDoc(userRef);
  if (atUid.exists()) {
    return;
  }

  const q = query(collection(db, "users"), where("email", "==", emailNorm));
  const byEmail = await getDocs(q);

  if (!byEmail.empty) {
    const primary = byEmail.docs[0];
    const d = primary.data();
    const batch = writeBatch(db);
    const merged: Record<string, unknown> = {
      email: user.email,
      name:
        (typeof d.name === "string" && d.name ? d.name : null) ||
        user.displayName ||
        "",
      role: typeof d.role === "string" && d.role ? d.role : "driver",
      active: d.active !== false,
      isActive: d.isActive !== false && d.active !== false,
      createdAt: d.createdAt ?? serverTimestamp(),
      googleLinkedAt: serverTimestamp(),
    };
    if (d.platformPermissions != null && typeof d.platformPermissions === "object") {
      merged.platformPermissions = d.platformPermissions;
    }
    if (typeof d.notes === "string" && d.notes.trim()) {
      merged.notes = d.notes;
    }
    batch.set(userRef, merged);
    for (const snap of byEmail.docs) {
      if (snap.id !== uid) {
        batch.delete(snap.ref);
      }
    }
    await batch.commit();
    return;
  }

  const batch = writeBatch(db);
  batch.set(userRef, {
    email: user.email,
    name: user.displayName || "",
    role: "driver",
    active: true,
    isActive: true,
    createdAt: serverTimestamp(),
  });
  await batch.commit();
}
