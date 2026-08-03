/**
 * Resolve Firestore users.name for display.
 * Never shows email when a name is available.
 * Read-only — does not modify user documents.
 */

import { collection, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "../../firebase/firebaseConfig";

const cacheByEmail = new Map<string, string>();
const cacheByUid = new Map<string, string>();
let loadedAll = false;
let loadAllPromise: Promise<void> | null = null;

function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function pickName(data: Record<string, unknown>): string | null {
  const name = data.name;
  if (typeof name === "string" && name.trim()) return name.trim();
  const displayName = data.displayName;
  if (typeof displayName === "string" && displayName.trim()) {
    return displayName.trim();
  }
  return null;
}

async function ensureUsersIndex(): Promise<void> {
  if (loadedAll) return;
  if (loadAllPromise) return loadAllPromise;
  loadAllPromise = (async () => {
    try {
      const snap = await getDocs(collection(db, "users"));
      snap.forEach((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const name = pickName(data);
        if (!name) return;
        cacheByUid.set(docSnap.id, name);
        const email =
          typeof data.email === "string" ? normalizeEmail(data.email) : "";
        if (email) cacheByEmail.set(email, name);
      });
      loadedAll = true;
    } catch (err) {
      console.warn("userDisplayName: failed to load users index", err);
    } finally {
      loadAllPromise = null;
    }
  })();
  return loadAllPromise;
}

async function lookupByEmail(email: string): Promise<string | null> {
  const key = normalizeEmail(email);
  if (cacheByEmail.has(key)) return cacheByEmail.get(key) ?? null;
  try {
    const q = query(collection(db, "users"), where("email", "==", key));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const name = pickName(snap.docs[0].data() as Record<string, unknown>);
    if (name) cacheByEmail.set(key, name);
    return name;
  } catch {
    return null;
  }
}

/**
 * Resolve a display name from an opaque actor string (email, uid, or name).
 * Falls back to a non-email label; never invents data.
 */
export async function resolveUserDisplayName(
  actor?: string | null
): Promise<string> {
  const raw = (actor || "").trim();
  if (!raw || raw === "system" || raw === "import" || raw === "user") {
    return raw || "System";
  }
  if (!looksLikeEmail(raw) && !cacheByUid.has(raw)) {
    // Already a human-readable name
    if (!/^[a-zA-Z0-9_-]{20,}$/.test(raw)) return raw;
  }

  await ensureUsersIndex();

  if (looksLikeEmail(raw)) {
    const byEmail = cacheByEmail.get(normalizeEmail(raw));
    if (byEmail) return byEmail;
    const fetched = await lookupByEmail(raw);
    if (fetched) return fetched;
    return "Unknown User";
  }

  if (cacheByUid.has(raw)) return cacheByUid.get(raw)!;

  return "Unknown User";
}

/** Sync best-effort from cache only (for render paths). */
export function resolveUserDisplayNameSync(actor?: string | null): string {
  const raw = (actor || "").trim();
  if (!raw || raw === "system" || raw === "import" || raw === "user") {
    return raw || "System";
  }
  if (looksLikeEmail(raw)) {
    const hit = cacheByEmail.get(normalizeEmail(raw));
    if (hit) return hit;
    return "Unknown User";
  }
  if (cacheByUid.has(raw)) return cacheByUid.get(raw)!;
  if (!looksLikeEmail(raw) && !/^[a-zA-Z0-9_-]{20,}$/.test(raw)) return raw;
  return "Unknown User";
}

/** Prefetch users index (call once on app start / Notification Centre mount). */
export function prefetchUserDisplayNames(): void {
  void ensureUsersIndex();
}

/** Current signed-in user's Firestore name (never email). */
export async function resolveCurrentUserDisplayName(): Promise<string> {
  const u = auth.currentUser;
  if (!u) return "System";
  await ensureUsersIndex();
  if (u.uid && cacheByUid.has(u.uid)) return cacheByUid.get(u.uid)!;
  if (u.email) {
    const byEmail = await resolveUserDisplayName(u.email);
    if (byEmail) return byEmail;
  }
  if (u.displayName?.trim()) return u.displayName.trim();
  return "Unknown User";
}
