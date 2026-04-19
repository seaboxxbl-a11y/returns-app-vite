/** Non-empty string that looks like an image URL or data URL. */
export function isLikelyImageSrc(
  src: string | null | undefined
): src is string {
  const s = typeof src === "string" ? src.trim() : "";
  if (!s) return false;
  return /^(data:image\/|https?:\/\/|blob:)/i.test(s);
}

export function logImagePreviewError(context: string, src: string): void {
  console.error(`[ImagePreview:${context}] invalid src or load failure`, src);
}
