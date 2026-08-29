/**
 * Supplier Payment production access — dry-run / execute.
 *
 * SAFETY:
 * - Default is --dry-run (no writes)
 * - --execute requires --yes and explicit confirmation unless --yes
 * - Refuses emulator environment variables
 * - All six authorised users must exist in Auth before any write
 *
 * Usage:
 *   npm run setup:production:supplier-payment-access:dry-run
 *   node scripts/setup-supplier-payment-production-access.cjs --execute --yes
 */

const fs = require("fs");
const path = require("path");
const readline = require("readline");
const {
  AUTHORIZED_SUPPLIER_PAYMENT_EMAILS,
  EMULATOR_TEST_EMAIL,
  mergeSupplierPaymentPermission,
  normalizeEmail,
} = require("./lib/supplierPaymentAccess.cjs");
const {
  PRODUCTION_PROJECT_ID,
  assertProductionProject,
  initProductionAccessClient,
  deleteTempServiceAccountKey,
  scanSupplierPaymentPermissions,
} = require("./lib/supplierPaymentProductionPreflight.cjs");

const ROOT = path.resolve(__dirname, "..");
const DEFAULT_REPORT = path.join(ROOT, "supplier-payment-production-access-report.json");

function parseArgs(argv) {
  return {
    dryRun: !argv.includes("--execute"),
    execute: argv.includes("--execute"),
    yes: argv.includes("--yes"),
    reportPath:
      argv.includes("--report") && argv[argv.indexOf("--report") + 1]
        ? path.resolve(argv[argv.indexOf("--report") + 1])
        : DEFAULT_REPORT,
  };
}

async function askConfirmation(projectId) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise((resolve) => {
    rl.question(
      `Type "APPLY-${projectId}" to confirm production permission writes: `,
      resolve
    );
  });
  rl.close();
  return answer.trim() === `APPLY-${projectId}`;
}

async function lookupAuthUsers(client, emails) {
  if (client.mode === "rest" || client.mode === "rest-write") {
    return client.lookupAuthUsers(emails);
  }
  const found = [];
  const missing = [];
  for (const email of emails) {
    try {
      const user = await client.auth.getUserByEmail(email);
      found.push({ email, uid: user.uid, displayName: user.displayName || null });
    } catch (err) {
      if (err && typeof err === "object" && err.code === "auth/user-not-found") {
        missing.push(email);
      } else {
        throw err;
      }
    }
  }
  return { found, missing };
}

async function getUserDocument(client, uid) {
  if (client.mode === "rest" || client.mode === "rest-write") {
    return client.getUserDoc(uid);
  }
  const ref = client.db.collection("users").doc(uid);
  const snap = await ref.get();
  return { exists: snap.exists, data: snap.exists ? snap.data() : {}, ref };
}

async function main() {
  const args = parseArgs(process.argv);
  const projectId = assertProductionProject();

  try {
    const client = args.execute
      ? await initProductionAccessClient(projectId, { write: true })
      : await initProductionAccessClient(projectId, { write: false });

    const { FieldValue } =
      client.mode === "admin" && args.execute
        ? await import("firebase-admin/firestore")
        : { FieldValue: null };

    console.log("==================================================");
    console.log("SUPPLIER PAYMENT PRODUCTION ACCESS");
    console.log("==================================================");
    console.log(`Mode:        ${args.dryRun ? "DRY RUN (no writes)" : "EXECUTE"}`);
    console.log(`Project:     ${projectId}`);
    console.log(
      `Credentials: ${
        client.mode === "admin"
          ? "Admin SDK"
          : client.mode === "rest-write"
            ? "gcloud user (Firestore REST merge)"
            : "gcloud user (REST read-only)"
      }`
    );
    console.log(`Emulator:    NO (env vars cleared)`);
    console.log("");

    const authLookup = await lookupAuthUsers(client, AUTHORIZED_SUPPLIER_PAYMENT_EMAILS);
    const permissionScan =
      client.mode === "rest" || client.mode === "rest-write"
        ? await client.scanSupplierPaymentPermissions(AUTHORIZED_SUPPLIER_PAYMENT_EMAILS)
        : await scanSupplierPaymentPermissions(client.db, AUTHORIZED_SUPPLIER_PAYMENT_EMAILS);

    const plannedGrants = [];
    const plannedRevokes = [];

    for (const user of authLookup.found) {
      const snap = await getUserDocument(client, user.uid);
      const existing = snap.exists ? snap.data : {};
      const currentFlag = existing.platformPermissions?.supplierPayment === true;
      const merged = mergeSupplierPaymentPermission(existing.platformPermissions, true);

      plannedGrants.push({
        email: user.email,
        uid: user.uid,
        userDocExists: snap.exists,
        currentSupplierPayment: currentFlag,
        plannedSupplierPayment: true,
        preservedPermissions: Object.keys(existing.platformPermissions || {}),
        role: existing.role || null,
        willWrite:
          !currentFlag ||
          JSON.stringify(existing.platformPermissions) !== JSON.stringify(merged),
      });
    }

    for (const row of permissionScan.unauthorisedWithAccess) {
      if (normalizeEmail(row.email) === normalizeEmail(EMULATOR_TEST_EMAIL)) continue;
      plannedRevokes.push({
        email: row.email,
        uid: row.uid,
        currentSupplierPayment: true,
        plannedSupplierPayment: false,
        reason: "Not in authorised Supplier Payment email list",
      });
    }

    const report = {
      generatedAt: new Date().toISOString(),
      mode: args.dryRun ? "dry-run" : "execute",
      projectId,
      credentialsMode: client.mode,
      authorisedEmails: AUTHORIZED_SUPPLIER_PAYMENT_EMAILS,
      authUsersFound: authLookup.found,
      authUsersMissing: authLookup.missing,
      existingSupplierPaymentUsers: permissionScan.withAccess,
      unauthorisedWithAccess: permissionScan.unauthorisedWithAccess,
      authorisedMissingFlag: permissionScan.authorisedMissingFlag,
      plannedGrants,
      plannedRevokes,
      blocked: authLookup.missing.length > 0,
      blockReason:
        authLookup.missing.length > 0
          ? `Missing Auth users: ${authLookup.missing.join(", ")}`
          : null,
    };

    console.log("AUTHORISED EMAILS — Auth lookup");
    for (const user of authLookup.found) {
      console.log(`  FOUND  ${user.email} → ${user.uid}`);
    }
    for (const email of authLookup.missing) {
      console.log(`  MISSING ${email}`);
    }
    console.log("");

    if (permissionScan.unauthorisedWithAccess.length > 0) {
      console.log("EXISTING supplierPayment=true (not in authorised list):");
      for (const row of permissionScan.unauthorisedWithAccess) {
        console.log(`  ${row.email} (${row.uid}) role=${row.role || "?"}`);
      }
      console.log("");
    }

    console.log(`Planned grants:  ${plannedGrants.length}`);
    console.log(`Planned revokes: ${plannedRevokes.length}`);
    console.log("");

    if (authLookup.missing.length > 0) {
      console.error("BLOCKED: All six authorised users must exist before any production write.");
      fs.writeFileSync(args.reportPath, JSON.stringify(report, null, 2), "utf8");
      console.log(`Report: ${args.reportPath}`);
      process.exit(1);
    }

    if (args.dryRun) {
      console.log("DRY RUN complete. No production writes performed.");
      fs.writeFileSync(args.reportPath, JSON.stringify(report, null, 2), "utf8");
      console.log(`Report: ${args.reportPath}`);
      return;
    }

    if (!args.yes) {
      const confirmed = await askConfirmation(projectId);
      if (!confirmed) {
        console.log("Cancelled — no production writes performed.");
        process.exit(0);
      }
    }

    const applied = { grants: [], revokes: [], errors: [] };

    for (const plan of plannedGrants) {
      try {
        if (client.mode === "rest-write") {
          const snap = await getUserDocument(client, plan.uid);
          const existing = snap.exists ? snap.data : {};
          if (!snap.exists) {
            throw new Error(`users/${plan.uid} does not exist — refusing to create a new user document`);
          }
          await client.grantSupplierPayment(plan.uid, existing.platformPermissions);
          applied.grants.push(plan.email);
          continue;
        }

        const ref = client.db.collection("users").doc(plan.uid);
        const snap = await ref.get();
        const existing = snap.exists ? snap.data() : {};
        const platformPermissions = mergeSupplierPaymentPermission(
          existing.platformPermissions,
          true
        );
        await ref.set(
          {
            email: plan.email,
            platformPermissions,
            updatedAt: FieldValue.serverTimestamp(),
            ...(snap.exists
              ? {}
              : {
                  createdAt: FieldValue.serverTimestamp(),
                  active: true,
                  isActive: true,
                }),
          },
          { merge: true }
        );
        applied.grants.push(plan.email);
      } catch (err) {
        applied.errors.push({
          email: plan.email,
          action: "grant",
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    for (const plan of plannedRevokes) {
      try {
        if (client.mode === "rest-write") {
          const snap = await getUserDocument(client, plan.uid);
          if (!snap.exists) continue;
          await client.revokeSupplierPayment(plan.uid, snap.data.platformPermissions);
          applied.revokes.push(plan.email);
          continue;
        }

        const ref = client.db.collection("users").doc(plan.uid);
        const snap = await ref.get();
        if (!snap.exists) continue;
        const existing = snap.data() || {};
        const platformPermissions = mergeSupplierPaymentPermission(
          existing.platformPermissions,
          false
        );
        await ref.set(
          { platformPermissions, updatedAt: FieldValue.serverTimestamp() },
          { merge: true }
        );
        applied.revokes.push(plan.email);
      } catch (err) {
        applied.errors.push({
          email: plan.email,
          action: "revoke",
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    report.applied = applied;
    report.mode = "execute";
    fs.writeFileSync(args.reportPath, JSON.stringify(report, null, 2), "utf8");
    console.log("EXECUTE complete:", applied);
    console.log(`Report: ${args.reportPath}`);
    if (applied.errors.length > 0) process.exit(1);
  } finally {
    deleteTempServiceAccountKey(projectId);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
