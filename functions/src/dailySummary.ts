/**
 * Scheduled: daily email summary of deliveries completed today (20:00 Indian/Mauritius).
 * Auth: EMAIL_USER + EMAIL_PASS, or GMAIL_USER + GMAIL_PASS (same as other mailers).
 */

import * as admin from "firebase-admin";
import * as functions from "firebase-functions/v1";
import * as nodemailer from "nodemailer";

const emailUser =
  (process.env.EMAIL_USER || process.env.GMAIL_USER || "").trim();
const emailPass =
  (process.env.EMAIL_PASS || process.env.GMAIL_PASS || "").trim();

const SUMMARY_TO = [
  "stephanedriant@seaboxx.mu",
  "contact@seaboxx.mu",
  "accounts1@seaboxx.mu",
  "yashramchurn73@gmail.com",
];

type DeliveryRow = {
  invoice: string;
  client: string;
  region: string;
};

function mauritiusTodayBounds(): {
  start: admin.firestore.Timestamp;
  endExclusive: admin.firestore.Timestamp;
  subjectDate: string;
} {
  const tz = "Indian/Mauritius";
  const yyyyMmDd = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const start = new Date(`${yyyyMmDd}T00:00:00+04:00`);
  const endExclusive = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const subjectDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());

  return {
    start: admin.firestore.Timestamp.fromDate(start),
    endExclusive: admin.firestore.Timestamp.fromDate(endExclusive),
    subjectDate,
  };
}

function rowFromDoc(
  data: admin.firestore.DocumentData,
  id: string
): DeliveryRow {
  const invoice = String(data.invoice ?? "").trim() || id;
  const client = String(data.client ?? data.clientName ?? "").trim() || "—";
  const region = String(data.region ?? "unknown").trim().toLowerCase() || "unknown";
  return { invoice, client, region };
}

async function fetchCompletedToday(
  db: admin.firestore.Firestore,
  collection: string,
  start: admin.firestore.Timestamp,
  endExclusive: admin.firestore.Timestamp
): Promise<DeliveryRow[]> {
  const snap = await db
    .collection(collection)
    .where("status", "==", "signed")
    .where("clientSignedAt", ">=", start)
    .where("clientSignedAt", "<", endExclusive)
    .get();

  const rows: DeliveryRow[] = [];
  snap.forEach((docSnap) => {
    rows.push(rowFromDoc(docSnap.data(), docSnap.id));
  });
  return rows;
}

function groupByRegion(rows: DeliveryRow[]): Record<string, DeliveryRow[]> {
  const out: Record<string, DeliveryRow[]> = {};
  for (const r of rows) {
    if (!out[r.region]) out[r.region] = [];
    out[r.region].push(r);
  }
  for (const k of Object.keys(out)) {
    out[k].sort((a, b) =>
      a.invoice.localeCompare(b.invoice, undefined, { numeric: true })
    );
  }
  return out;
}

function buildBody(byRegion: Record<string, DeliveryRow[]>): string {
  const regions = Object.keys(byRegion).sort();
  if (regions.length === 0) {
    return "Today: No completed deliveries\n";
  }
  let body = "";
  for (const region of regions) {
    const list = byRegion[region];
    const label = region.toUpperCase();
    body += `${label}: ${list.length} deliveries\n`;
    for (const d of list) {
      body += `${d.invoice} - ${d.client}\n`;
    }
    body += "\n";
  }
  return body.trimEnd() + "\n";
}

export const sendDailySummary = functions.pubsub
  .schedule("0 20 * * *")
  .timeZone("Indian/Mauritius")
  .onRun(async () => {
    if (!emailUser || !emailPass) {
      console.error(
        "sendDailySummary: missing EMAIL_USER/EMAIL_PASS or GMAIL_USER/GMAIL_PASS; skip send"
      );
      return null;
    }
    void [mauritiusTodayBounds, fetchCompletedToday, groupByRegion, buildBody];

    const db = admin.firestore();
    const tz = "Indian/Mauritius";
    const yyyyMmDd = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const snapshot = await db
      .collection("deliveries")
      .where("status", "==", "signed")
      .where("deliveryDate", "==", yyyyMmDd)
      .orderBy("completedAt", "asc")
      .get();

    const regionOrder = ["north", "west", "south", "east", "supermarket"];
    const grouped: Record<string, string[]> = {
      north: [],
      west: [],
      south: [],
      east: [],
      supermarket: [],
    };

    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const invoice = String(data.invoice ?? "").trim() || docSnap.id;
      const client = String(data.client ?? data.clientName ?? "").trim() || "—";
      const regionRaw = String(data.region ?? "").trim().toLowerCase();
      const region = regionOrder.includes(regionRaw) ? regionRaw : "supermarket";
      const completedAt = data.completedAt as { toDate?: () => Date } | undefined;
      const date = completedAt?.toDate ? completedAt.toDate() : null;
      const hhmm = date
        ? new Intl.DateTimeFormat("en-GB", {
            timeZone: tz,
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).format(date)
        : "--:--";
      grouped[region].push(`- ${hhmm} — ${invoice} - ${client}`);
    });

    let body = `Daily Delivery Report (${yyyyMmDd})\n\n`;
    const total = snapshot.size;
    if (total === 0) {
      body += "No deliveries completed today\n";
    } else {
      for (const region of regionOrder) {
        const entries = grouped[region];
        if (entries.length === 0) continue;
        const regionTitle = region.charAt(0).toUpperCase() + region.slice(1);
        body += `📍 ${regionTitle}\n`;
        body += `${entries.join("\n")}\n\n`;
      }
      body += `Total: ${total}\n`;
    }

    const subject = `Daily Delivery Summary - ${yyyyMmDd}`;

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: emailUser,
        pass: emailPass,
      },
    });

    await transporter.sendMail({
      from: emailUser,
      to: SUMMARY_TO,
      subject,
      text: body,
    });

    console.log(
      `sendDailySummary: sent (${total} deliveries, ${yyyyMmDd})`
    );
    return null;
  });
