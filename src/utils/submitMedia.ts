/** Canvas JPEG compression before Firestore submit (same data URL shape as before). */
export const SUBMIT_MEDIA_TIMEOUT_MS = 15_000;
const PHOTO_MAX_WIDTH = 800;
const PHOTO_JPEG_QUALITY = 0.7;

export function compressFileToJpegDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("FileReader failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image load failed"));
      img.onload = () => {
        try {
          const scale =
            img.width > PHOTO_MAX_WIDTH ? PHOTO_MAX_WIDTH / img.width : 1;
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("No canvas context"));
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", PHOTO_JPEG_QUALITY));
        } catch (e) {
          reject(e);
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<T>((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error(label + " timeout")),
      ms
    );
  });
  return Promise.race([
    p.finally(() => {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    }),
    timeoutPromise,
  ]);
}

/**
 * Compress each photo; failed photos are skipped (logged). Whole batch is capped at `SUBMIT_MEDIA_TIMEOUT_MS`.
 * On batch timeout or total failure, returns [] so submit can continue without photos.
 */
export async function compressPhotoFilesForSubmit(files: File[]): Promise<string[]> {
  if (!files.length) return [];
  try {
    const settled = await withTimeout(
      Promise.allSettled(files.map((file) => compressFileToJpegDataUrl(file))),
      SUBMIT_MEDIA_TIMEOUT_MS,
      "UPLOAD_PHOTOS"
    );
    const out: string[] = [];
    for (const s of settled) {
      if (s.status === "fulfilled") out.push(s.value);
      else console.error("[submitMedia] photo failed", s.reason);
    }
    return out;
  } catch (e) {
    console.error("[submitMedia] UPLOAD_PHOTOS batch timeout or error", e);
    return [];
  }
}
