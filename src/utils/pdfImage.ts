import type { jsPDF } from "jspdf";
import { pdfRasterFormat } from "./imageToDataUrl";

function loadNaturalSize(src: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        w: img.naturalWidth || img.width,
        h: img.naturalHeight || img.height,
      });
    img.onerror = () => reject(new Error("image natural size"));
    img.src = src;
  });
}

/** Fit inside maxW × maxH without upscaling beyond intrinsic size. */
export function pdfImageFitBox(
  nw: number,
  nh: number,
  maxW: number,
  maxH: number
): { w: number; h: number } {
  const scale = Math.min(maxW / nw, maxH / nh, 1);
  return {
    w: Math.max(1, nw * scale),
    h: Math.max(1, nh * scale),
  };
}

/** Embed raster in jsPDF; prefers high-quality compression when the runtime supports it. */
export function pdfAddImageHQ(
  pdf: jsPDF,
  src: string,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const fmt = src.startsWith("data:") ? pdfRasterFormat(src) : "JPEG";
  const p = pdf as jsPDF & { addImage: (...args: unknown[]) => void };
  try {
    p.addImage(src, fmt, x, y, w, h, undefined, "SLOW");
  } catch {
    try {
      pdf.addImage(src, fmt, x, y, w, h);
    } catch {
      pdf.addImage(src, "JPEG", x, y, w, h);
    }
  }
}

/**
 * Signatures / transparent PNGs: force PNG (or WEBP) and FAST compression so alpha is preserved.
 * Does not fall back to JPEG (that would drop transparency).
 */
export function pdfAddImagePngTransparent(
  pdf: jsPDF,
  src: string,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const fmt: "PNG" | "WEBP" = src.startsWith("data:image/webp")
    ? "WEBP"
    : "PNG";
  const p = pdf as jsPDF & { addImage: (...args: unknown[]) => void };
  try {
    p.addImage(src, fmt, x, y, w, h, undefined, "FAST");
  } catch {
    try {
      pdf.addImage(src, fmt, x, y, w, h, undefined, "FAST");
    } catch {
      pdf.addImage(src, fmt, x, y, w, h);
    }
  }
}

/**
 * Same as pdfAddImageHQ but uses intrinsic image dimensions scaled to maxW/maxH
 * so aspect ratio is preserved and raster is not arbitrarily squashed.
 */
export async function pdfAddImageHQFit(
  pdf: jsPDF,
  src: string,
  x: number,
  y: number,
  maxW: number,
  maxH: number
): Promise<void> {
  try {
    const { w: nw, h: nh } = await loadNaturalSize(src);
    const { w, h } = pdfImageFitBox(nw, nh, maxW, maxH);
    pdfAddImageHQ(pdf, src, x, y, w, h);
  } catch {
    pdfAddImageHQ(pdf, src, x, y, maxW, maxH);
  }
}

/** Like pdfAddImageHQFit but uses PNG/FAST path for transparent signatures. */
export async function pdfAddImageSignatureFit(
  pdf: jsPDF,
  src: string,
  x: number,
  y: number,
  maxW: number,
  maxH: number
): Promise<void> {
  try {
    const { w: nw, h: nh } = await loadNaturalSize(src);
    const { w, h } = pdfImageFitBox(nw, nh, maxW, maxH);
    pdfAddImagePngTransparent(pdf, src, x, y, w, h);
  } catch {
    pdfAddImagePngTransparent(pdf, src, x, y, maxW, maxH);
  }
}
