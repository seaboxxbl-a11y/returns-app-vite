import jsPDF from "jspdf";
import { normalizeFirestorePhotos, safeImage } from "./imageToDataUrl";
import { pdfAddImageHQFit, pdfAddImageSignatureFit } from "./pdfImage";

/**
 * Storage object path: `{root}/{YYYY}/{MM}/{DD}/{...pathAfterDate}`.
 * Keeps uploads grouped by local calendar day without changing callers’ upload/download APIs.
 */
export function buildStoragePathWithYyyyMmDd(
  root: string,
  ...pathAfterDate: string[]
): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const tail = pathAfterDate.join("/");
  return `${root}/${year}/${month}/${day}/${tail}`;
}

function getDriverName(usersList: any[], email?: string): string {
  if (!email) return "Unknown";
  const found = usersList.find((u: any) => u.email === email);
  if (found?.name) return found.name;
  return email;
}

/** Matches server/client logic: existing Storage link on the document. */
export function hasStoredPdfLink(data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  const fileUrl = typeof d.fileUrl === "string" ? d.fileUrl.trim() : "";
  if (fileUrl && /^https?:\/\//i.test(fileUrl)) return true;
  const filePath = typeof d.filePath === "string" ? d.filePath.trim() : "";
  if (filePath && !/^https?:\/\//i.test(filePath) && filePath.includes("/")) {
    return true;
  }
  return false;
}

export async function buildPaymentReceiptPdfBlob(
  p: any,
  usersList: any[]
): Promise<Blob> {
  const pdf = new jsPDF();

  pdf.setFontSize(16);
  pdf.text("SEABOXX LTD", 20, 20);

  pdf.setFontSize(11);
  pdf.text("Complexe Ventura Hotel", 20, 28);
  pdf.text("Route Royale – Grand-Baie", 20, 34);
  pdf.text("Tel: (+230) 269 18 12 / 59130392", 20, 40);
  pdf.text("VAT: 27147881", 20, 46);
  pdf.text("BRN: C12109281", 20, 52);

  pdf.line(20, 56, 190, 56);

  pdf.setFontSize(14);
  pdf.text("PAYMENT RECEIPT", 20, 68);

  pdf.setFontSize(11);

  pdf.text(`Payment ID: ${p.paymentId}`, 20, 80);
  pdf.text(`Client: ${p.clientName}`, 20, 88);
  pdf.text(`Type: ${p.paymentType}`, 20, 96);
  pdf.text(`Amount: Rs ${p.amount}`, 20, 104);

  let y = 116;

  pdf.text("Invoices:", 20, y);
  y += 8;

  p.invoices?.forEach((i: any) => {
    pdf.text(i.number, 30, y);
    y += 6;
  });

  pdf.text(
    `Collected By: ${getDriverName(usersList, p.createdBy || "")}`,
    20,
    y + 10
  );

  let sigY = y + 25;

  const clientSigUrl = p.clientSignature
    ? String(p.clientSignature).trim()
    : "";
  const clientSigData = clientSigUrl ? await safeImage(clientSigUrl) : null;
  if (clientSigData) {
    pdf.text("Client Signature:", 20, sigY);
    await pdfAddImageSignatureFit(pdf, clientSigData, 20, sigY + 5, 88, 40);
  } else if (clientSigUrl) {
    console.warn(
      "Payment PDF: client signature could not be loaded:",
      clientSigUrl
    );
  }

  const driverSigUrl = p.driverSignature
    ? String(p.driverSignature).trim()
    : "";
  const driverSigData = driverSigUrl ? await safeImage(driverSigUrl) : null;
  if (driverSigData) {
    pdf.text("Driver Signature:", 110, sigY);
    await pdfAddImageSignatureFit(pdf, driverSigData, 110, sigY + 5, 88, 40);
  } else if (driverSigUrl) {
    console.warn(
      "Payment PDF: driver signature could not be loaded:",
      driverSigUrl
    );
  }

  const PAGE_HEIGHT = 280;

  const photoUrls = normalizeFirestorePhotos(p.photos);

  if (photoUrls.length > 0) {
    let py = sigY + 50;
    pdf.setFontSize(11);
    pdf.text("Payment Photos:", 20, py);
    py += 10;

    for (const photo of photoUrls) {
      const dataUrl = await safeImage(photo);

      if (!dataUrl) continue;

      if (py + 60 > PAGE_HEIGHT) {
        pdf.addPage();
        py = 20;
        pdf.setFontSize(11);
        pdf.text("Payment Photos (continued):", 20, py);
        py += 10;
      }

      await pdfAddImageHQFit(pdf, dataUrl, 10, py, 190, 72);
      py += 78;
    }
  }

  return pdf.output("blob");
}

export async function buildReturnReceiptPdfBlob(
  r: any,
  usersList: any[]
): Promise<Blob> {
  const pdf = new jsPDF();

  let y = 20;

  pdf.setFontSize(16);
  pdf.text("SEABOXX LTD", 105, 20, { align: "center" });

  pdf.setFontSize(11);
  pdf.text("Complexe Ventura Hotel", 105, 28, { align: "center" });
  pdf.text("Route Royale - Grand-Baie", 105, 34, { align: "center" });
  pdf.text("Tel: (+230) 269 18 12 / 59130392", 105, 40, { align: "center" });
  pdf.text("VAT: 27147881", 105, 46, { align: "center" });
  pdf.text("BRN: C12109281", 105, 52, { align: "center" });

  y = 65;
  pdf.line(20, 60, 190, 60);

  pdf.setFontSize(18);
  pdf.text("RETURN RECEIPT", 105, y, { align: "center" });

  y += 15;

  pdf.setFontSize(12);
  pdf.text("Seaboxx Ltd.", 20, y);

  y += 10;

  pdf.text(`Return ID: ${r.returnId}`, 20, y);
  y += 10;

  pdf.text(`Client: ${r.clientName}`, 20, y);
  y += 10;

  pdf.text(`Created By: ${getDriverName(usersList, r.createdBy)}`, 20, y);
  y += 10;

  if (r.createdAt) {
    let createdStr = "";
    try {
      if (typeof r.createdAt.toDate === "function") {
        createdStr = r.createdAt.toDate().toLocaleString("en-GB");
      } else if (r.createdAt instanceof Date) {
        createdStr = r.createdAt.toLocaleString("en-GB");
      }
    } catch {
      /* ignore */
    }
    if (createdStr) {
      pdf.text(`Created At: ${createdStr}`, 20, y);
      y += 10;
    }
  }

  if (r.reason) {
    pdf.text(`Reason: ${r.reason}`, 20, y);
    y += 15;
  }

  pdf.setFontSize(14);
  pdf.text("Products Returned", 20, y);

  y += 10;

  pdf.setFontSize(12);

  r.items?.forEach((item: any) => {
    pdf.text(`• ${item.product} — Qty: ${item.quantity}`, 20, y);
    y += 8;
  });

  if (r.clientSignature) {
    y += 10;
    pdf.text("Client Signature:", 20, y);
    y += 5;
    const sigSrc = await safeImage(String(r.clientSignature).trim());
    if (sigSrc) {
      await pdfAddImageSignatureFit(pdf, sigSrc, 20, y, 80, 40);
      y += 48;
    }
  }

  const retPhotos = normalizeFirestorePhotos(r.photos);
  if (retPhotos.length > 0) {
    y += 8;
    pdf.setFontSize(11);
    pdf.text("Return Photos:", 20, y);
    y += 8;
    const PAGE_H = 280;
    for (const ph of retPhotos) {
      const img = await safeImage(ph);
      if (!img) continue;
      if (y + 55 > PAGE_H) {
        pdf.addPage();
        y = 20;
      }
      await pdfAddImageHQFit(pdf, img, 10, y, 180, 56);
      y += 62;
    }
  }

  pdf.setFontSize(10);
  pdf.text("Seaboxx Ltd.", 20, 285);

  return pdf.output("blob");
}
