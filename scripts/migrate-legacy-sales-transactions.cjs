/**
 * One-time migration: migrateLegacySalesTransactions()
 *
 * Removes historical duplicate ax_salesTransactions docs using the SAME stable
 * business key as the Analytics importer (SHA-256 of normalized key).
 *
 * Usage:
 *   node scripts/migrate-legacy-sales-transactions.cjs --dry-run
 *   node scripts/migrate-legacy-sales-transactions.cjs --execute
 *
 * Does NOT modify dashboard / KPI code.
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const COLLECTION = "ax_salesTransactions";
const PROJECT = "seaboxx-returns";
const SA = "firebase-adminsdk-fbsvc@seaboxx-returns.iam.gserviceaccount.com";
const KEY_PATH = path.join(
  process.env.TEMP || process.env.TMP || "/tmp",
  "sa-firebase-adminsdk-sales-migrate-temp.json"
);
const REPORT_DIR = path.join(
  process.env.USERPROFILE || process.env.HOME || ROOT,
  "Desktop",
  "exec-dashboard-period-audit-2026-07-26-to-29"
);

// ---------------------------------------------------------------------------
// Stable business key — MUST match src/analytics/utils/salesBusinessKey.ts
// ---------------------------------------------------------------------------

function normalizeSalesText(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizeSalesDate(value) {
  const raw = String(value ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  return normalizeSalesText(raw);
}

function normalizeSalesNumber(value) {
  if (value == null || value === "") return "";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  const n = Number(String(value).replace(/\s/g, "").replace(",", "."));
  if (Number.isFinite(n)) return String(n);
  return normalizeSalesText(value);
}

function buildSalesBusinessKey(input) {
  const invoiceNumber = normalizeSalesText(input.invoiceNumber);
  const date = normalizeSalesDate(input.date);
  const productCode = normalizeSalesText(input.productCode);
  const productName = normalizeSalesText(input.productName);
  const product = productCode || productName;
  const amount = normalizeSalesNumber(input.amount);
  const quantity = normalizeSalesNumber(input.quantity);
  return [invoiceNumber, date, product, amount, quantity].join("|");
}

function salesBusinessKeyDocId(input) {
  const key = buildSalesBusinessKey(input);
  return crypto.createHash("sha256").update(key, "utf8").digest("hex");
}

function businessKeyFromDoc(data) {
  if (typeof data._businessKey === "string" && data._businessKey) {
    return data._businessKey;
  }
  return buildSalesBusinessKey({
    invoiceNumber: data.invoiceNumber,
    date: data.date,
    productCode: data.productCode,
    productName: data.productName,
    amount: data.amount,
    quantity: data.quantity,
  });
}

function parseTimestampMs(value) {
  if (value == null) return null;
  if (typeof value === "string") {
    const t = Date.parse(value);
    return Number.isFinite(t) ? t : null;
  }
  if (typeof value.toDate === "function") {
    try {
      return value.toDate().getTime();
    } catch (_) {
      return null;
    }
  }
  if (typeof value._seconds === "number") return value._seconds * 1000;
  if (typeof value.seconds === "number") return value.seconds * 1000;
  return null;
}

/** Oldest = earliest createdAt, then updatedAt, then id. */
function pickOldest(docs) {
  return docs.slice().sort((a, b) => {
    const ac = parseTimestampMs(a.data.createdAt);
    const bc = parseTimestampMs(b.data.createdAt);
    if (ac != null && bc != null && ac !== bc) return ac - bc;
    if (ac != null && bc == null) return -1;
    if (ac == null && bc != null) return 1;
    const au = parseTimestampMs(a.data.updatedAt);
    const bu = parseTimestampMs(b.data.updatedAt);
    if (au != null && bu != null && au !== bu) return au - bu;
    if (au != null && bu == null) return -1;
    if (au == null && bu != null) return 1;
    return String(a.id).localeCompare(String(b.id));
  })[0];
}

function run(cmd) {
  return execSync(cmd, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function createTempKey() {
  if (fs.existsSync(KEY_PATH)) fs.unlinkSync(KEY_PATH);
  run(
    `gcloud iam service-accounts keys create "${KEY_PATH}" --iam-account=${SA} --project=${PROJECT}`
  );
  const keyJson = JSON.parse(fs.readFileSync(KEY_PATH, "utf8"));
  return keyJson.private_key_id;
}

function deleteTempKey(keyId) {
  try {
    run(
      `gcloud iam service-accounts keys delete ${keyId} --iam-account=${SA} --project=${PROJECT} --quiet`
    );
  } catch (e) {
    console.error("WARN: failed to delete SA key", keyId, e.message || e);
  }
  try {
    if (fs.existsSync(KEY_PATH)) fs.unlinkSync(KEY_PATH);
  } catch (_) {
    /* ignore */
  }
}

function parseMode(argv) {
  const dry = argv.includes("--dry-run");
  const exec = argv.includes("--execute");
  if (dry && exec) {
    throw new Error("Pass only one of --dry-run or --execute");
  }
  if (!dry && !exec) {
    throw new Error(
      "Usage: node scripts/migrate-legacy-sales-transactions.cjs --dry-run | --execute"
    );
  }
  return dry ? "dry-run" : "execute";
}

/**
 * Plan actions for one business-key group.
 * Never deletes the only surviving copy of a business row.
 */
function planGroup(businessKey, stableId, members) {
  const actions = {
    businessKey,
    stableId,
    keepId: null,
    migrateFromId: null,
    deleteIds: [],
    kind: "keep", // keep | migrate | dedupe
  };

  if (members.length === 0) return actions;

  const stableMember = members.find((m) => m.id === stableId);

  if (stableMember) {
    // Stable hashed doc exists → keep it, delete every legacy sibling.
    actions.keepId = stableId;
    actions.kind = members.length > 1 ? "dedupe" : "keep";
    actions.deleteIds = members
      .filter((m) => m.id !== stableId)
      .map((m) => m.id);
    return actions;
  }

  // Only legacy documents exist.
  const oldest = pickOldest(members);
  actions.keepId = stableId;
  actions.migrateFromId = oldest.id;
  actions.kind = "migrate";
  // Rewrite oldest → stable id, then delete ALL legacy ids (including oldest).
  // Never leave zero copies: migrate writes stable first, then deletes.
  actions.deleteIds = members.map((m) => m.id);
  return actions;
}

function stripUndefined(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/**
 * Core migration entry point.
 * @param {{ db: FirebaseFirestore.Firestore; dryRun: boolean }} options
 */
async function migrateLegacySalesTransactions(options) {
  const { db, dryRun } = options;
  const report = {
    mode: dryRun ? "dry-run" : "execute",
    startedAt: new Date().toISOString(),
    collection: COLLECTION,
    totalScanned: 0,
    uniqueBusinessKeys: 0,
    duplicatesRemoved: 0,
    documentsMigrated: 0,
    documentsKept: 0,
    groupsWithDuplicates: 0,
    groupsMigrated: 0,
    groupsAlreadyStable: 0,
    errors: [],
    sampleDeletes: [],
    sampleMigrations: [],
  };

  console.log(`[${report.mode}] Scanning ${COLLECTION}…`);
  const snap = await db.collection(COLLECTION).get();
  report.totalScanned = snap.size;
  console.log(`[${report.mode}] Scanned ${snap.size} documents`);

  /** @type {Map<string, { id: string, data: Record<string, unknown> }[]>} */
  const groups = new Map();

  for (const doc of snap.docs) {
    const data = doc.data() || {};
    const key = businessKeyFromDoc(data);
    const list = groups.get(key) || [];
    list.push({ id: doc.id, data });
    groups.set(key, list);
  }

  report.uniqueBusinessKeys = groups.size;
  console.log(`[${report.mode}] Unique business keys: ${groups.size}`);

  const plans = [];
  for (const [businessKey, members] of groups.entries()) {
    // Target id = SHA-256 of the grouping business key (same as importer).
    const targetId = crypto
      .createHash("sha256")
      .update(businessKey, "utf8")
      .digest("hex");
    const plan = planGroup(businessKey, targetId, members);
    plans.push({ ...plan, members });
  }

  // Safety: never plan a delete of a keep target without a migrate write when migrating.
  for (const plan of plans) {
    if (plan.kind === "migrate" && !plan.migrateFromId) {
      report.errors.push({
        businessKey: plan.businessKey,
        error: "Migrate plan missing source document — skipped",
      });
    }
    if (
      plan.kind === "migrate" &&
      plan.deleteIds.length > 0 &&
      !plan.migrateFromId
    ) {
      plan.deleteIds = [];
    }
  }

  const BATCH_LIMIT = 400;
  let batch = db.batch();
  let batchCount = 0;

  async function flush() {
    if (batchCount === 0) return;
    if (!dryRun) {
      await batch.commit();
    }
    batch = db.batch();
    batchCount = 0;
  }

  async function enqueueSet(id, data) {
    if (dryRun) {
      batchCount += 1;
      if (batchCount >= BATCH_LIMIT) await flush();
      return;
    }
    batch.set(db.collection(COLLECTION).doc(id), data, { merge: false });
    batchCount += 1;
    if (batchCount >= BATCH_LIMIT) await flush();
  }

  async function enqueueDelete(id) {
    if (dryRun) {
      batchCount += 1;
      if (batchCount >= BATCH_LIMIT) await flush();
      return;
    }
    batch.delete(db.collection(COLLECTION).doc(id));
    batchCount += 1;
    if (batchCount >= BATCH_LIMIT) await flush();
  }

  let processed = 0;
  for (const plan of plans) {
    processed += 1;
    if (processed % 5000 === 0) {
      console.log(
        `[${report.mode}] Planned ${processed}/${plans.length} groups…`
      );
    }

    try {
      if (plan.kind === "keep") {
        report.documentsKept += 1;
        report.groupsAlreadyStable += 1;
        continue;
      }

      if (plan.kind === "dedupe") {
        report.documentsKept += 1;
        report.groupsWithDuplicates += 1;
        for (const delId of plan.deleteIds) {
          // Never delete the kept stable id
          if (delId === plan.keepId) continue;
          await enqueueDelete(delId);
          report.duplicatesRemoved += 1;
          if (report.sampleDeletes.length < 30) {
            report.sampleDeletes.push({
              businessKey: plan.businessKey,
              deletedId: delId,
              keptId: plan.keepId,
            });
          }
        }
        continue;
      }

      if (plan.kind === "migrate") {
        const source = plan.members.find((m) => m.id === plan.migrateFromId);
        if (!source) {
          report.errors.push({
            businessKey: plan.businessKey,
            error: `Source doc ${plan.migrateFromId} not found`,
          });
          continue;
        }

        // Only one copy: rewrite to stable id, then delete legacy — never delete-only.
        const payload = stripUndefined({
          ...source.data,
          _businessKey: plan.businessKey,
          _migratedFromId: source.id,
          _migratedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          createdAt:
            source.data.createdAt ||
            source.data.updatedAt ||
            new Date().toISOString(),
        });

        await enqueueSet(plan.stableId, payload);
        report.documentsMigrated += 1;
        report.groupsMigrated += 1;
        report.documentsKept += 1;

        if (report.sampleMigrations.length < 30) {
          report.sampleMigrations.push({
            businessKey: plan.businessKey,
            fromId: source.id,
            toId: plan.stableId,
            alsoDelete: plan.deleteIds.filter((id) => id !== source.id),
          });
        }

        for (const delId of plan.deleteIds) {
          if (delId === plan.stableId) continue; // never delete the new stable copy
          await enqueueDelete(delId);
          if (delId !== source.id) {
            report.duplicatesRemoved += 1;
          }
          // Deleting the migrated-from legacy id is not a "duplicate removed"
          // in the sense of losing a row — it is the rewrite cleanup.
          if (report.sampleDeletes.length < 30 && delId !== source.id) {
            report.sampleDeletes.push({
              businessKey: plan.businessKey,
              deletedId: delId,
              keptId: plan.stableId,
            });
          }
        }
        // Count extra legacy siblings beyond the migrated source as duplicates.
        report.groupsWithDuplicates += plan.deleteIds.length > 1 ? 1 : 0;
      }
    } catch (err) {
      report.errors.push({
        businessKey: plan.businessKey,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await flush();

  report.finishedAt = new Date().toISOString();
  return report;
}

/**
 * Post-migration audit: count duplicate business keys (expect 0).
 */
async function auditSalesDuplicates(db) {
  const snap = await db.collection(COLLECTION).get();
  const groups = new Map();
  for (const doc of snap.docs) {
    const data = doc.data() || {};
    const key = businessKeyFromDoc(data);
    const list = groups.get(key) || [];
    list.push(doc.id);
    groups.set(key, list);
  }
  const dupGroups = [...groups.entries()].filter(([, ids]) => ids.length > 1);
  return {
    totalDocuments: snap.size,
    uniqueBusinessKeys: groups.size,
    duplicateBusinessKeyGroups: dupGroups.length,
    extraDocumentsBeyondOnePerKey: dupGroups.reduce(
      (s, [, ids]) => s + (ids.length - 1),
      0
    ),
    sampleDuplicateGroups: dupGroups.slice(0, 20).map(([key, ids]) => ({
      businessKey: key,
      count: ids.length,
      docIds: ids,
    })),
  };
}

async function main() {
  const mode = parseMode(process.argv.slice(2));
  const dryRun = mode === "dry-run";
  let keyId = null;

  try {
    keyId = createTempKey();
    console.log("TEMP_SA_KEY_CREATED", keyId);

    const adminPath = path.join(
      ROOT,
      "functions",
      "node_modules",
      "firebase-admin"
    );
    let admin;
    try {
      admin = require(adminPath);
    } catch (_) {
      admin = require("firebase-admin");
    }
    const sa = require(KEY_PATH);
    admin.initializeApp({
      credential: admin.credential.cert(sa),
      projectId: PROJECT,
    });
    const db = admin.firestore();

    const report = await migrateLegacySalesTransactions({ db, dryRun });

    if (!fs.existsSync(REPORT_DIR)) {
      fs.mkdirSync(REPORT_DIR, { recursive: true });
    }
    const reportPath = path.join(
      REPORT_DIR,
      dryRun
        ? "sales-migration-dry-run-report.json"
        : "sales-migration-execute-report.json"
    );
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), "utf8");

    console.log("================================");
    console.log("Mode:", report.mode);
    console.log("Total scanned:", report.totalScanned);
    console.log("Unique business keys:", report.uniqueBusinessKeys);
    console.log("Duplicates removed:", report.duplicatesRemoved);
    console.log("Documents migrated:", report.documentsMigrated);
    console.log("Documents kept:", report.documentsKept);
    console.log("Errors:", report.errors.length);
    console.log("Report:", reportPath);
    console.log("================================");

    if (!dryRun) {
      console.log("Running post-migration duplicate audit…");
      const audit = await auditSalesDuplicates(db);
      const auditPath = path.join(
        REPORT_DIR,
        "sales-migration-post-audit.json"
      );
      fs.writeFileSync(auditPath, JSON.stringify(audit, null, 2), "utf8");
      console.log("Post-audit totalDocuments:", audit.totalDocuments);
      console.log("Post-audit uniqueBusinessKeys:", audit.uniqueBusinessKeys);
      console.log(
        "Post-audit duplicateBusinessKeyGroups:",
        audit.duplicateBusinessKeyGroups
      );
      console.log("Post-audit report:", auditPath);
      if (audit.duplicateBusinessKeyGroups !== 0) {
        console.error(
          "FAIL: Expected duplicate business keys = 0, got",
          audit.duplicateBusinessKeyGroups
        );
        process.exitCode = 2;
      } else {
        console.log("PASS: Duplicate business keys = 0");
      }
    }

    if (report.errors.length) {
      console.error("Migration completed with errors:", report.errors.length);
      process.exitCode = process.exitCode || 1;
    }
  } finally {
    if (keyId) deleteTempKey(keyId);
  }
}

module.exports = {
  migrateLegacySalesTransactions,
  auditSalesDuplicates,
  buildSalesBusinessKey,
  salesBusinessKeyDocId,
};

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
