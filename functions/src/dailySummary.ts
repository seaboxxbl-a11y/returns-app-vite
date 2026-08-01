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
  "store@seaboxx.mu",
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
    const EMAILS_ENABLED = false;

    if (!EMAILS_ENABLED) {
      console.log("Emails disabled globally");
      return;
    }
    console.log("🔥 GCLOUD PROJECT:", process.env.GCLOUD_PROJECT);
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
      .collection("deliveries_v3")
      .get();
    console.log("🔥 SNAPSHOT SIZE:", snapshot.size);
    console.log("PROJECT ID:", process.env.GCLOUD_PROJECT);
    console.log("COLLECTION USED:", "deliveries_v3");
    console.log("RAW SNAPSHOT SIZE:", snapshot.size);
    snapshot.forEach((doc) => {
      console.log("RAW DOC:", doc.id, doc.data());
    });

    const now = new Date();

    const local = new Date(
      now.toLocaleString("en-US", { timeZone: tz })
    );

    const startOfDay = new Date(local);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(local);
    endOfDay.setHours(23, 59, 59, 999);
    console.log("START:", startOfDay);
    console.log("END:", endOfDay);

    const allRows = snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      const completedAt = data.completedAt;
      console.log("CHECK DELIVERY:", {
        invoice: data.invoice,
        completedAt,
      });
      return {
        id: docSnap.id,
        data,
        completedAt,
      };
    });

    const deliveries = snapshot.docs.map((docSnap) => docSnap.data() as Record<string, unknown>);
    console.log("ALL deliveries fetched:", deliveries.length);
    deliveries.forEach((d) => {
      console.log("DELIVERY:", {
        status: d.status,
        completedAt: d.completedAt,
        clientSignedAt: d.clientSignedAt,
        createdAt: d.createdAt,
      });
    });

    const todayRows = allRows.filter((row) => {
      const completedAt = row.completedAt;
      if (!completedAt) {
        return false;
      }

      const completedAtDate =
        (completedAt as { toDate?: () => Date } | undefined)?.toDate?.() ||
        completedAt;
      if (!completedAtDate) {
        return false;
      }

      const tz = "Indian/Mauritius";

      const completedLocal = new Date(
        (completedAtDate as Date).toLocaleString("en-US", { timeZone: tz })
      );

      const nowLocal = new Date(
        new Date().toLocaleString("en-US", { timeZone: tz })
      );

      const isToday =
        completedLocal.toDateString() === nowLocal.toDateString();

      return isToday;
    });
    const filtered = todayRows;
    console.log("Filtered deliveries count:", filtered.length);

    todayRows.sort((a, b) => {
      const ta = a.completedAt ? a.completedAt.getTime() : 0;
      const tb = b.completedAt ? b.completedAt.getTime() : 0;
      return ta - tb;
    });

    console.log(`sendDailySummary: fetched deliveries today=${todayRows.length}`);
    if (todayRows.length > 0) {
      console.log("sendDailySummary: sample delivery", {
        id: todayRows[0].id,
        invoice: todayRows[0].data.invoice,
        client: todayRows[0].data.client ?? todayRows[0].data.clientName,
        status: todayRows[0].data.status,
        completedAt: todayRows[0].data.completedAt,
        clientSignedAt: todayRows[0].data.clientSignedAt,
        createdAt: todayRows[0].data.createdAt,
      });
    }

    let body = `Daily Delivery Report (${yyyyMmDd})\n\n`;
    if (todayRows.length === 0) {
      body += "No deliveries completed today.\n";
    } else {
      for (const row of todayRows) {
        const invoice = String(row.data.invoice ?? "").trim() || row.id;
        const client = String(row.data.client ?? row.data.clientName ?? "").trim() || "—";
        const hhmm = row.completedAt
          ? new Intl.DateTimeFormat("en-GB", {
              timeZone: tz,
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            }).format(row.completedAt)
          : "--:--";
        body += `- ${invoice} - ${client} - ${hhmm}\n`;
      }
    }

    if (!body.trim()) {
      body = "No data available for this report.";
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
      `sendDailySummary: sent (${todayRows.length} deliveries, ${yyyyMmDd})`
    );
    return null;
  });
