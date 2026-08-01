/**
 * Batch writer — Firestore writeBatch chunks (max 400 ops) (Sprint A4).
 */

import {
  writeBatch,
  type DocumentReference,
  type Firestore,
} from "firebase/firestore";
import { db } from "../../../firebase/firebaseConfig";

export type BatchOp =
  | { type: "set"; ref: DocumentReference; data: Record<string, unknown>; merge?: boolean }
  | { type: "delete"; ref: DocumentReference };

export type BatchWriteProgress = {
  written: number;
  total: number;
  batchIndex: number;
};

const BATCH_LIMIT = 400;

export async function commitBatches(
  ops: BatchOp[],
  options: {
    firestore?: Firestore;
    signal?: AbortSignal;
    onProgress?: (p: BatchWriteProgress) => void;
    onBatchCommitted?: (paths: string[]) => void | Promise<void>;
  } = {}
): Promise<{ committedPaths: string[] }> {
  const firestore = options.firestore ?? db;
  const committedPaths: string[] = [];
  let written = 0;
  const total = ops.length;

  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    if (options.signal?.aborted) {
      throw new DOMException("Import cancelled", "AbortError");
    }
    const chunk = ops.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(firestore);
    const paths: string[] = [];

    for (const op of chunk) {
      if (op.type === "set") {
        batch.set(op.ref, op.data, { merge: op.merge ?? true });
        paths.push(op.ref.path);
      } else {
        batch.delete(op.ref);
        paths.push(op.ref.path);
      }
    }

    try {
      await batch.commit();
    } catch (err) {
      // Retry once
      await delay(400);
      if (options.signal?.aborted) {
        throw new DOMException("Import cancelled", "AbortError");
      }
      await batch.commit();
    }

    committedPaths.push(...paths);
    written += chunk.length;
    await options.onBatchCommitted?.(paths);
    options.onProgress?.({
      written,
      total,
      batchIndex: Math.floor(i / BATCH_LIMIT),
    });
  }

  return { committedPaths };
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
