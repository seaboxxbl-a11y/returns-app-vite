import jsPDF from "jspdf";
import { pdfAddImageHQFit } from "../../utils/pdfImage";
import {
  blobToObjectUrl,
  loadImageNaturalSize,
  normalizeImageOrientation,
  revokeObjectUrl,
} from "./imageOrientation";

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function buildPdfFromImageBlobs(
  pages: Blob[],
  fileName: string
): Promise<File> {
  if (pages.length === 0) {
    throw new Error("At least one page is required.");
  }

  const normalizedPages = await Promise.all(
    pages.map((page) => normalizeImageOrientation(page))
  );
  const dataUrls = await Promise.all(normalizedPages.map(blobToDataUrl));

  const firstSize = await loadImageNaturalSize(dataUrls[0]);
  const pdf = new jsPDF({
    orientation: firstSize.w > firstSize.h ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
  });

  for (let i = 0; i < dataUrls.length; i++) {
    if (i > 0) {
      const size = await loadImageNaturalSize(dataUrls[i]);
      pdf.addPage("a4", size.w > size.h ? "landscape" : "portrait");
    }

    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 8;
    await pdfAddImageHQFit(
      pdf,
      dataUrls[i],
      margin,
      margin,
      pageW - margin * 2,
      pageH - margin * 2
    );
  }

  const blob = pdf.output("blob");
  return new File([blob], fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`, {
    type: "application/pdf",
  });
}

export function defaultScanPdfFileName(
  context: "invoice" | "credit_note" | "gift"
): string {
  switch (context) {
    case "invoice":
      return "invoice.pdf";
    case "credit_note":
      return "credit-note.pdf";
    default:
      return "document.pdf";
  }
}

export async function buildPdfPreviewUrl(file: File): Promise<string> {
  return blobToObjectUrl(file);
}

export function releasePdfPreviewUrl(url: string | null | undefined): void {
  revokeObjectUrl(url);
}
