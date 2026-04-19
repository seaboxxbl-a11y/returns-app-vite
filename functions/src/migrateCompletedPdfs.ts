/**
 * One-time: move `deliveries/completed/{region}/file` → `deliveries/completed/{YYYY-MM-DD}/file`.
 * Invoke via Firebase callable with data: { confirmKey: "CONFIRM_MIGRATE_COMPLETED_DELIVERY_PDFS" }.
 */

import * as admin from "firebase-admin";
import type { QueryDocumentSnapshot } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";

const CONFIRM_KEY = "CONFIRM_MIGRATE_COMPLETED_DELIVERY_PDFS";
const PREFIX = "deliveries/completed/";
const DATE_SEGMENT = /^\d{4}-\d{2}-\d{2}$/;

function formatYyyyMmDd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function folderFromDelivery(data: admin.firestore.DocumentData): string {
  const inv = data.invoiceDate;
  if (inv && typeof (inv as { toDate?: () => Date }).toDate === "function") {
    const d = (inv as { toDate: () => Date }).toDate();
    if (d instanceof Date && !isNaN(d.getTime())) return formatYyyyMmDd(d);
  }
  if (typeof inv === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(inv)) return inv;
    if (/^\d{4}-\d{2}-\d{2}/.test(inv)) return inv.slice(0, 10);
    const p = Date.parse(inv);
    if (!isNaN(p)) return formatYyyyMmDd(new Date(p));
  }
  const c = data.createdAt;
  if (c && typeof (c as { toDate?: () => Date }).toDate === "function") {
    const d = (c as { toDate: () => Date }).toDate();
    if (d instanceof Date && !isNaN(d.getTime())) return formatYyyyMmDd(d);
  }
  return "unknown";
}

function buildDownloadUrl(bucketName: string, destPath: string, token: string): string {
  const enc = encodeURIComponent(destPath);
  return `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${enc}?alt=media&token=${token}`;
}

export const migrateCompletedDeliveryPdfs = onCall(
  { region: "us-central1", timeoutSeconds: 540, memory: "512MiB" },
  async (request) => {
    if (request.data?.confirmKey !== CONFIRM_KEY) {
      throw new HttpsError("permission-denied", "Invalid confirmation key.");
    }

    const bucket = admin.storage().bucket();
    const db = admin.firestore();
    const [files] = await bucket.getFiles({ prefix: PREFIX });

    const deliveriesSnap = await db.collection("deliveries").get();
    const byFilePath = new Map<string, QueryDocumentSnapshot>();
    deliveriesSnap.forEach((docSnap) => {
      const fp = docSnap.data().filePath;
      if (typeof fp === "string" && fp.length > 0) {
        byFilePath.set(fp, docSnap);
      }
    });

    const logs: string[] = [];
    let moved = 0;
    let skipped = 0;

    for (const f of files) {
      const name = f.name;
      if (!name.startsWith(PREFIX)) {
        skipped++;
        logs.push(`SKIP (prefix): ${name}`);
        continue;
      }

      const relative = name.slice(PREFIX.length);
      const slash = relative.indexOf("/");
      if (slash === -1) {
        skipped++;
        logs.push(`SKIP (no segment): ${name}`);
        continue;
      }

      const segment = relative.slice(0, slash);
      const fileName = relative.slice(slash + 1);
      if (!fileName) {
        skipped++;
        logs.push(`SKIP (no filename): ${name}`);
        continue;
      }

      if (DATE_SEGMENT.test(segment) || segment === "unknown") {
        skipped++;
        logs.push(`SKIP (already dated): ${name}`);
        continue;
      }

      const docSnap = byFilePath.get(name);
      if (!docSnap) {
        skipped++;
        logs.push(`SKIP (no Firestore filePath match): ${name}`);
        continue;
      }

      const folder = folderFromDelivery(docSnap.data());
      const dest = `${PREFIX}${folder}/${fileName}`;
      if (dest === name) {
        skipped++;
        continue;
      }

      const destFile = bucket.file(dest);
      const [exists] = await destFile.exists();
      if (exists) {
        skipped++;
        logs.push(`SKIP (destination exists): ${dest}`);
        continue;
      }

      await f.copy(destFile);
      await f.delete();

      let fileUrl: string | undefined;
      try {
        const [meta] = await destFile.getMetadata();
        const raw = meta.metadata?.firebaseStorageDownloadTokens;
        if (typeof raw === "string" && raw) {
          const token = raw.split(",")[0].trim();
          if (token) {
            fileUrl = buildDownloadUrl(bucket.name, dest, token);
          }
        }
      } catch (e) {
        logger.warn("migrateCompletedPdfs: metadata after copy", e);
      }

      const update: Record<string, unknown> = { filePath: dest };
      if (fileUrl) update.fileUrl = fileUrl;

      await docSnap.ref.update(update);

      moved++;
      logs.push(`MOVED: ${name} -> ${dest}`);
      logger.info(`migrateCompletedPdfs MOVED ${name} -> ${dest}`);
    }

    return {
      moved,
      skipped,
      totalFiles: files.length,
      logs: logs.slice(0, 400),
    };
  }
);
