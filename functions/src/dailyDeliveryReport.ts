/**
 * Scheduled: daily email summary of completed deliveries by region (21:00 Indian/Mauritius).
 * Uses GMAIL_USER + GMAIL_PASS (same as sendDocumentToClient), e.g. functions/.env.
 */

import * as admin from "firebase-admin";
import * as functions from "firebase-functions/v1";
import * as nodemailer from "nodemailer";

const gmailUser = process.env.GMAIL_USER;
const gmailPass = process.env.GMAIL_PASS;

const REPORT_TO = [
  "stephanedriant@seaboxx.mu",
  "accounts1@seaboxx.mu",
  "contact@seaboxx.mu",
];

export const dailyDeliveryReport = functions.pubsub
  .schedule("0 21 * * *")
  .timeZone("Indian/Mauritius")
  .onRun(async () => {
    const EMAILS_ENABLED = false;

    if (!EMAILS_ENABLED) {
      console.log("Emails disabled globally");
      return;
    }
    if (!gmailUser || !gmailPass) {
      console.error(
        "dailyDeliveryReport: missing GMAIL_USER or GMAIL_PASS; skip send"
      );
      return null;
    }

    const today = new Date().toISOString().slice(0, 10);

    const snapshot = await admin
      .firestore()
      .collection("deliveries")
      .where("deliveryDate", "==", today)
      .where("status", "==", "completed")
      .get();

    const byRegion: Record<string, number> = {};

    snapshot.forEach((docSnap) => {
      const d = docSnap.data();
      const region = String(d.region || "unknown").toLowerCase();
      if (!byRegion[region]) byRegion[region] = 0;
      byRegion[region]++;
    });

    let report = `Daily Delivery Report (${today})\n\n`;

    Object.keys(byRegion).forEach((region) => {
      report += `${region}: ${byRegion[region]} deliveries\n`;
    });

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    await transporter.sendMail({
      from: gmailUser,
      to: REPORT_TO,
      subject: `Daily Delivery Report - ${today}`,
      text: report,
    });

    return null;
  });
