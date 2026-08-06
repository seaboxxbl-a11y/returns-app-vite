/**
 * Persist preferred language — user profile (Firestore) + localStorage fallback.
 * UI preference only; does not alter business documents.
 */

import {
  collection,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import type { AppLanguage } from "./types";
import { DEFAULT_LANGUAGE, LANGUAGE_STORAGE_KEY } from "./types";

export function readStoredLanguage(): AppLanguage | null {
  try {
    const v = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (v === "en" || v === "fr") return v;
  } catch {
    /* ignore */
  }
  return null;
}

export function writeStoredLanguage(language: AppLanguage): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    /* ignore */
  }
}

export async function loadLanguageFromProfile(
  email: string
): Promise<AppLanguage | null> {
  try {
    const q = query(
      collection(db, "users"),
      where("email", "==", email.toLowerCase())
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const lang = snap.docs[0].data().preferredLanguage;
    if (lang === "en" || lang === "fr") return lang;
  } catch {
    /* ignore */
  }
  return null;
}

export async function saveLanguageToProfile(
  email: string,
  language: AppLanguage
): Promise<void> {
  writeStoredLanguage(language);
  try {
    const q = query(
      collection(db, "users"),
      where("email", "==", email.toLowerCase())
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    await updateDoc(snap.docs[0].ref, { preferredLanguage: language });
  } catch {
    /* localStorage already saved */
  }
}

export function resolveInitialLanguage(
  profileLang: AppLanguage | null
): AppLanguage {
  return profileLang ?? readStoredLanguage() ?? DEFAULT_LANGUAGE;
}
