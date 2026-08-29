/**
 * Normalize image orientation (EXIF) before PDF embedding.
 * Uses createImageBitmap when available; falls back to manual JPEG EXIF read.
 */

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function readJpegExifOrientation(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return 1;

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    const marker = view.getUint16(offset);
    offset += 2;
    if (marker === 0xffe1) {
      const length = view.getUint16(offset);
      const exifStart = offset + 2;
      if (
        view.getUint32(exifStart) !== 0x45786966 ||
        view.getUint16(exifStart + 4) !== 0x0000
      ) {
        offset += length;
        continue;
      }
      const tiffStart = exifStart + 6;
      const little = view.getUint16(tiffStart) === 0x4949;
      const get16 = (pos: number) =>
        little ? view.getUint16(pos, true) : view.getUint16(pos, false);
      const get32 = (pos: number) =>
        little ? view.getUint32(pos, true) : view.getUint32(pos, false);

      const ifdOffset = tiffStart + get32(tiffStart + 4);
      const entries = get16(ifdOffset);
      for (let i = 0; i < entries; i++) {
        const entry = ifdOffset + 2 + i * 12;
        if (get16(entry) === 0x0112) return get16(entry + 8) || 1;
      }
      return 1;
    }
    if ((marker & 0xff00) !== 0xff00) break;
    const segmentLength = view.getUint16(offset);
    offset += segmentLength;
  }
  return 1;
}

function drawOrientedImage(
  img: CanvasImageSource,
  width: number,
  height: number,
  orientation: number
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported.");

  const swap = orientation >= 5 && orientation <= 8;
  canvas.width = swap ? height : width;
  canvas.height = swap ? width : height;

  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, width, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, width, height);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, height);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, height, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, height, width);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, width);
      break;
    default:
      break;
  }

  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

async function normalizeWithExifReader(source: Blob): Promise<Blob> {
  const buffer = await source.arrayBuffer();
  const orientation = readJpegExifOrientation(buffer);
  const dataUrl = await blobToDataUrl(source);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas =
          orientation === 1
            ? (() => {
                const c = document.createElement("canvas");
                c.width = img.naturalWidth;
                c.height = img.naturalHeight;
                c.getContext("2d")?.drawImage(img, 0, 0);
                return c;
              })()
            : drawOrientedImage(
                img,
                img.naturalWidth,
                img.naturalHeight,
                orientation
              );
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Failed to encode image."))),
          "image/jpeg",
          0.92
        );
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error("Failed to load image."));
    img.src = dataUrl;
  });
}

export async function normalizeImageOrientation(source: Blob): Promise<Blob> {
  if (!source.type.startsWith("image/")) return source;

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(source, {
        imageOrientation: "from-image",
      } as ImageBitmapOptions);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported.");
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      return new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) =>
            blob ? resolve(blob) : reject(new Error("Failed to encode image.")),
          "image/jpeg",
          0.92
        );
      });
    } catch {
      return normalizeWithExifReader(source);
    }
  }

  return normalizeWithExifReader(source);
}

export async function fileToNormalizedJpegBlob(file: File): Promise<Blob> {
  return normalizeImageOrientation(file);
}

export function loadImageNaturalSize(src: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        w: img.naturalWidth || img.width,
        h: img.naturalHeight || img.height,
      });
    img.onerror = () => reject(new Error("Failed to read image size."));
    img.src = src;
  });
}

export function blobToObjectUrl(blob: Blob): string {
  return URL.createObjectURL(blob);
}

export function revokeObjectUrl(url: string | null | undefined): void {
  if (url) URL.revokeObjectURL(url);
}
