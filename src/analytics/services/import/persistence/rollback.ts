/**
 * Rollback — delete docs written by a failed import job (Sprint A4).
 */

import { doc, type Firestore } from "firebase/firestore";
import { db } from "../../../firebase/firebaseConfig";
import { commitBatches, type BatchOp } from "./batchWriter";
import { importLog } from "./importLogger";

export async function rollbackWrittenPaths(
  paths: string[],
  options: { firestore?: Firestore; signal?: AbortSignal } = {}
): Promise<void> {
  if (!paths.length) return;
  importLog("warn", `Rolling back ${paths.length} documents`);
  const firestore = options.firestore ?? db;
  const ops: BatchOp[] = paths.map((path) => {
    const parts = path.split("/");
    const col = parts[0];
    const id = parts.slice(1).join("/");
    return { type: "delete", ref: doc(firestore, col, id) };
  });
  await commitBatches(ops, { firestore, signal: options.signal });
}
