/**
 * Callable: fetch delivery PDF server-side, embed OPS or client PNG signature with pdf-lib,
 * upload to Storage, return download URL (avoids browser fetch/CORS on tablets).
 */

import * as admin from "firebase-admin";
import { randomUUID } from "crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { onCall, HttpsError } from "firebase-functions/v2/https";

function decodeBase64Png(input: string): Uint8Array {
  let s = input.trim();
  const m = s.match(/^data:image\/png;base64,/i);
  if (m) s = s.slice(m[0].length);
  const buf = Buffer.from(s, "base64");
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

async function fetchPdfBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new HttpsError(
      "internal",
      `Failed to fetch PDF: ${res.status} ${res.statusText}`
    );
  }
  return new Uint8Array(await res.arrayBuffer());
}

async function embedOpsInPdf(
  pdfBytes: Uint8Array,
  pngBytes: Uint8Array,
  opsName: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const opsSignatureImage = await pdfDoc.embedPng(pngBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const page = pages[pages.length - 1];
  page.drawImage(opsSignatureImage, { x: 360, y: 95, width: 140, height: 50 });
  // OPS name (align with "Préparé par")
  page.drawText(opsName.trim() || "—", {
    x: 390,
    y: 87,
    size: 10,
    font,
    color: rgb(0, 0, 0),
  });
  return new Uint8Array(await pdfDoc.save());
}

async function embedClientInPdf(
  pdfBytes: Uint8Array,
  pngBytes: Uint8Array,
  clientName: string,
  formattedDate: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const clientSignatureImage = await pdfDoc.embedPng(pngBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const page = pages[pages.length - 1];
  // Client signature (move slightly DOWN)
  page.drawImage(clientSignatureImage, { x: 120, y: 40, width: 200, height: 80 });
  // Client name (move DOWN to "Nom du client")
  page.drawText(clientName.trim() || "—", {
    x: 120,
    y: 90,
    size: 10,
    font,
    color: rgb(0, 0, 0),
  });
  // Date (move DOWN from paragraph into proper line)
  page.drawText(formattedDate.trim() || "—", {
    x: 120,
    y: 115,
    size: 10,
    font,
    color: rgb(0, 0, 0),
  });
  return new Uint8Array(await pdfDoc.save());
}

function buildFirebaseDownloadUrl(bucketName: string, objectPath: string, token: string): string {
  const encoded = encodeURIComponent(objectPath);
  return `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encoded}?alt=media&token=${token}`;
}

export const embedDeliverySignature = onCall(
  { region: "us-central1", timeoutSeconds: 120, memory: "512MiB" },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "Sign in required.");
    }

    const deliveryId =
      typeof request.data?.deliveryId === "string" ? request.data.deliveryId.trim() : "";
    const type = request.data?.type === "ops" || request.data?.type === "client"
      ? request.data.type
      : "";
    const signatureImage =
      typeof request.data?.signatureImage === "string" ? request.data.signatureImage : "";
    const name = typeof request.data?.name === "string" ? request.data.name.trim() : "";
    const date = typeof request.data?.date === "string" ? request.data.date.trim() : "";
    const deliveryDate =
      typeof request.data?.deliveryDate === "string"
        ? request.data.deliveryDate.trim()
        : "";
    if (!deliveryId) {
      throw new HttpsError("invalid-argument", "deliveryId is required.");
    }
    if (!type) {
      throw new HttpsError("invalid-argument", 'type must be "ops" or "client".');
    }
    if (!signatureImage) {
      throw new HttpsError("invalid-argument", "signatureImage is required.");
    }
    if (!name) {
      throw new HttpsError("invalid-argument", "name is required.");
    }
    if (type === "client" && !date) {
      throw new HttpsError("invalid-argument", "date is required for client signing.");
    }

    const db = admin.firestore();
    let snap = await db.collection("deliveries_v3").doc(deliveryId).get();
    if (!snap.exists) {
      snap = await db.collection("deliveries").doc(deliveryId).get();
    }
    if (!snap.exists) {
      throw new HttpsError("not-found", "Delivery not found.");
    }

    const docData = snap.data() as Record<string, unknown>;
    const storedUrl =
      typeof docData.fileUrl === "string" ? docData.fileUrl.trim() : "";
    if (!storedUrl || !/^https:\/\//i.test(storedUrl)) {
      throw new HttpsError(
        "failed-precondition",
        "Delivery has no valid HTTPS fileUrl."
      );
    }

    const collName = snap.ref.parent.id;
    if (type === "ops" && collName === "deliveries_v3" && !deliveryDate) {
      throw new HttpsError(
        "invalid-argument",
        "deliveryDate is required for ops signing."
      );
    }
    if (type === "client" && collName === "deliveries_v3") {
      const stored =
        typeof docData.deliveryDate === "string"
          ? docData.deliveryDate.trim()
          : "";
      if (!stored) {
        throw new HttpsError(
          "failed-precondition",
          "Delivery has no scheduled date; complete OPS signing first."
        );
      }
    }

    let pngBytes: Uint8Array;
    try {
      pngBytes = decodeBase64Png(signatureImage);
    } catch {
      throw new HttpsError("invalid-argument", "Invalid signatureImage base64.");
    }
    if (pngBytes.byteLength < 100) {
      throw new HttpsError("invalid-argument", "Signature image is too small.");
    }

    let pdfBytes: Uint8Array;
    try {
      pdfBytes = await fetchPdfBytes(storedUrl);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new HttpsError("internal", `PDF download failed: ${msg}`);
    }

    let outPdf: Uint8Array;
    if (type === "ops") {
      outPdf = await embedOpsInPdf(pdfBytes, pngBytes, name);
    } else {
      outPdf = await embedClientInPdf(pdfBytes, pngBytes, name, date);
    }

    const basePath =
      collName === "deliveries_v3"
        ? `deliveries_v3/${deliveryId}`
        : `deliveries/${deliveryId}`;
    const objectPath =
      type === "ops" ? `${basePath}/ops_signed.pdf` : `${basePath}/final.pdf`;

    const bucket = admin.storage().bucket();
    const token = randomUUID();
    const buffer = Buffer.from(outPdf);

    await bucket.file(objectPath).save(buffer, {
      resumable: false,
      metadata: {
        contentType: "application/pdf",
        metadata: {
          firebaseStorageDownloadTokens: token,
        },
      },
    });

    const fileUrl = buildFirebaseDownloadUrl(bucket.name, objectPath, token);

    return { fileUrl };
  }
);
