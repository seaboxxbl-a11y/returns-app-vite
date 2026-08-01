/**
 * Transaction / import-job manager (Sprint A4).
 * Tracks written paths for atomic-style rollback across batches.
 */

import {
  doc,
  setDoc,
  updateDoc,
  getDoc,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";
import { auth, db } from "../../../firebase/firebaseConfig";
import type { AnalyticsImportMode } from "../../../config/importModes";
import type { AnalyticsImportSourceType } from "../../../models/import";
import type {
  AnalyticsImportJobStatusA4,
  ImportJobRecord,
} from "../../../models/import/ImportResult";
import { ANALYTICS_COLLECTIONS } from "../../collections";
import { importLog } from "./importLogger";
import { rollbackWrittenPaths } from "./rollback";

function requireUser(): { uid: string; email: string } {
  const u = auth.currentUser;
  if (!u) throw new Error("You must be signed in to import Analytics data.");
  return { uid: u.uid, email: u.email || u.uid };
}

export function createJobId(): string {
  return `axjob_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function beginImportJob(input: {
  jobId: string;
  importType: AnalyticsImportSourceType;
  mode: AnalyticsImportMode;
  fileName: string;
  firestore?: Firestore;
}): Promise<ImportJobRecord> {
  const { uid, email } = requireUser();
  const firestore = input.firestore ?? db;
  const record: ImportJobRecord = {
    id: input.jobId,
    importType: input.importType,
    mode: input.mode,
    fileName: input.fileName,
    userId: uid,
    userEmail: email,
    status: "importing",
    startedAt: new Date().toISOString(),
    completedAt: null,
    writtenDocPaths: [],
    errorMessage: null,
  };
  await setDoc(doc(firestore, ANALYTICS_COLLECTIONS.importJobs, input.jobId), {
    ...record,
    createdAt: serverTimestamp(),
  });
  importLog("info", "Import job started", { jobId: input.jobId });
  return record;
}

export async function appendJobPaths(
  jobId: string,
  paths: string[],
  firestore: Firestore = db
): Promise<void> {
  if (!paths.length) return;
  const ref = doc(firestore, ANALYTICS_COLLECTIONS.importJobs, jobId);
  const snap = await getDoc(ref);
  const existing = (snap.data()?.writtenDocPaths as string[]) || [];
  // Cap stored paths to avoid huge docs; keep latest window
  const merged = [...existing, ...paths].slice(-5000);
  await updateDoc(ref, { writtenDocPaths: merged });
}

export async function finishImportJob(
  jobId: string,
  status: AnalyticsImportJobStatusA4,
  errorMessage: string | null = null,
  firestore: Firestore = db
): Promise<void> {
  await updateDoc(doc(firestore, ANALYTICS_COLLECTIONS.importJobs, jobId), {
    status,
    errorMessage,
    completedAt: new Date().toISOString(),
  });
  importLog("info", "Import job finished", { jobId, status });
}

export async function failAndRollback(
  jobId: string,
  paths: string[],
  errorMessage: string,
  firestore: Firestore = db
): Promise<void> {
  try {
    await rollbackWrittenPaths(paths, { firestore });
    await finishImportJob(jobId, "rolledBack", errorMessage, firestore);
  } catch (err) {
    await finishImportJob(
      jobId,
      "failed",
      `${errorMessage} (rollback incomplete: ${err instanceof Error ? err.message : String(err)})`,
      firestore
    );
    throw err;
  }
}
