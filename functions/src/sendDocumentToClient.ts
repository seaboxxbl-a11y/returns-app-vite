/**
 * Callable: email a link to the existing PDF (fileUrl or Storage filePath on the doc).
 * Optional `internalReport: true` (returns only): email fixed ops addresses, set reportSentAt/reportSentBy.
 *
 * Gmail SMTP auth: set GMAIL_USER and GMAIL_PASS in the environment (e.g. functions/.env).
 */

import * as admin from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import * as nodemailer from "nodemailer";

const gmailUser = process.env.GMAIL_USER;
const gmailPass = process.env.GMAIL_PASS;

const CC_EMAILS = [
  "accounts1@seaboxx.mu",
  "stephanedriant@seaboxx.mu",
  "contact@seaboxx.mu",
];

const INTERNAL_REPORT_TO = [
  "stephanedriant@seaboxx.mu",
  "accounts1@seaboxx.mu",
  "contact@seaboxx.mu",
];

function normalizeStoragePath(p: string): string {
  const t = p.trim();
  if (t.startsWith("gs://")) {
    const m = t.match(/^gs:\/\/[^/]+\/(.+)$/);
    return m ? m[1] : t;
  }
  return t;
}

async function resolvePdfLink(data: admin.firestore.DocumentData): Promise<string> {
  const fileUrl = typeof data.fileUrl === "string" ? data.fileUrl.trim() : "";
  if (fileUrl && /^https?:\/\//i.test(fileUrl)) {
    return fileUrl;
  }

  const rawPath = typeof data.filePath === "string" ? data.filePath.trim() : "";
  const filePath = rawPath ? normalizeStoragePath(rawPath) : "";
  if (filePath && !/^https?:\/\//i.test(filePath) && filePath.includes("/")) {
    const bucket = admin.storage().bucket();
    const [url] = await bucket.file(filePath).getSignedUrl({
      action: "read",
      expires: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });
    return url;
  }

  throw new HttpsError(
    "failed-precondition",
    "No PDF on this document. Add fileUrl or filePath before sending."
  );
}

function getMailer(
  gmailUser: string | undefined,
  gmailPass: string | undefined
): { transporter: nodemailer.Transporter; from: string } | null {
  const u = typeof gmailUser === "string" ? gmailUser.trim() : "";
  const p = typeof gmailPass === "string" ? gmailPass.trim() : "";
  if (!u || !p) {
    return null;
  }
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: u,
      pass: p,
    },
  });
  return { transporter, from: u };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const sendDocumentToClient = onCall(
  { region: "us-central1", timeoutSeconds: 120, memory: "512MiB" },
  async (request) => {
    const EMAILS_ENABLED = false;

    if (!EMAILS_ENABLED) {
      console.log("Emails disabled globally");
      return;
    }
    if (!request.auth?.uid) {
      throw new HttpsError("unauthenticated", "Sign in required.");
    }

    const internalReport = request.data?.internalReport === true;
    const docId = typeof request.data?.docId === "string" ? request.data.docId.trim() : "";
    const email = typeof request.data?.email === "string" ? request.data.email.trim() : "";
    const collection =
      request.data?.collection === "payments" || request.data?.collection === "returns"
        ? request.data.collection
        : "";

    if (!docId || !collection) {
      throw new HttpsError("invalid-argument", "docId and collection are required.");
    }
    if (!internalReport && (!email || !EMAIL_RE.test(email))) {
      throw new HttpsError("invalid-argument", "Valid email is required.");
    }
    if (internalReport && collection !== "returns") {
      throw new HttpsError("invalid-argument", "Internal report is only for returns.");
    }

    const db = admin.firestore();
    const snap = await db.collection(collection).doc(docId).get();
    if (!snap.exists) {
      throw new HttpsError("not-found", "Document not found.");
    }

    const data = snap.data() as admin.firestore.DocumentData;

    if (collection === "payments") {
      if (data.status !== "Approved" && data.status !== "Rejected") {
        throw new HttpsError("failed-precondition", "Payment must be approved or rejected.");
      }
    } else {
      if (data.status !== "Closed – Approved" && data.status !== "Closed – Rejected") {
        throw new HttpsError("failed-precondition", "Return must be closed.");
      }
    }

    const mail = getMailer(gmailUser, gmailPass);
    if (!mail) {
      throw new HttpsError(
        "failed-precondition",
        "Email is not configured (check .env GMAIL_USER and GMAIL_PASS)"
      );
    }

    const downloadUrl = await resolvePdfLink(data);
    const subject = internalReport
      ? "Seaboxx - Return warehouse report"
      : "Seaboxx - Document";
    const text = `Please find your document here: ${downloadUrl}`;

    if (internalReport) {
      await mail.transporter.sendMail({
        from: mail.from,
        to: INTERNAL_REPORT_TO.join(", "),
        subject,
        text,
      });
      await snap.ref.update({
        reportSentAt: FieldValue.serverTimestamp(),
        reportSentBy: request.auth.token.email ?? request.auth.uid,
      });
    } else {
      await mail.transporter.sendMail({
        from: mail.from,
        to: email,
        cc: CC_EMAILS,
        subject,
        text,
      });
      await snap.ref.update({
        sentToClient: true,
        sentAt: FieldValue.serverTimestamp(),
        sentVia: "email",
        sentEmail: email,
      });
    }

    return { ok: true };
  }
);
