import { ref, getBlob } from "firebase/storage";
import { storage } from "../firebase/firebaseConfig";

/** Normalize Firestore `photos` (array, single value, or missing). */
export function normalizeFirestorePhotos(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw.filter(Boolean)
    : raw
      ? [raw]
      : [];
  return arr
    .map((x) => (typeof x === "string" ? x : String(x)))
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function firebaseStorageObjectPath(url: string): string | null {
  try {
    const i = url.indexOf("/o/");
    if (i === -1) return null;
    const start = i + 3;
    const q = url.indexOf("?", start);
    if (q === -1) return null;
    return decodeURIComponent(url.slice(start, q));
  } catch {
    return null;
  }
}

async function getFirebaseImageAsDataURL(url: string): Promise<string | null> {
  try {
    if (!url.includes("firebasestorage")) return null;

    const path = firebaseStorageObjectPath(url);
    if (!path) return null;
    const fileRef = ref(storage, path);

    const blob = await getBlob(fileRef);

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.error("Firebase fetch failed:", url, e);
    return null;
  }
}

export async function fetchImageAsDataURL(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      mode: "cors",
      credentials: "omit",
    });

    if (!res.ok) {
      console.warn("Fetch failed:", res.status, url);
      return null;
    }

    const blob = await res.blob();

    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.error("Fetch error:", url, e);
    return null;
  }
}

/**
 * 1) Firebase Storage SDK (auth-aware getBlob)
 * 2) fetch → data URL
 * 3) raw URL for jsPDF fallback
 */
export async function safeImage(url: string): Promise<string | null> {
  if (!url?.trim()) return null;

  const trimmed = url.trim();

  const firebaseData = await getFirebaseImageAsDataURL(trimmed);
  if (firebaseData) return firebaseData;

  const fetched = await fetchImageAsDataURL(trimmed);
  if (fetched) return fetched;

  console.warn("Fallback to raw URL:", trimmed);
  return trimmed;
}

/** jsPDF format from data URL MIME. */
export function pdfRasterFormat(dataUrl: string): "JPEG" | "PNG" | "WEBP" {
  if (dataUrl.startsWith("data:image/png")) return "PNG";
  if (dataUrl.startsWith("data:image/webp")) return "WEBP";
  return "JPEG";
}
