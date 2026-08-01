/**
 * Web Worker entry for Analytics Excel parsing (Sprint A3).
 */

import type { AnalyticsImportSourceType } from "../../models/import";
import { parseAnalyticsBuffer } from "./parsePipeline";
import { AnalyticsParserError } from "./parserErrors";

export type ParseWorkerRequest = {
  type: "parse";
  buffer: ArrayBuffer;
  fileName: string;
  sourceType: AnalyticsImportSourceType;
};

export type ParseWorkerProgress = {
  type: "progress";
  phase: string;
  percent: number;
  detail?: string;
};

export type ParseWorkerSuccess = {
  type: "result";
  result: Awaited<ReturnType<typeof parseAnalyticsBuffer>>;
};

export type ParseWorkerFailure = {
  type: "error";
  message: string;
  code: string;
};

self.onmessage = async (event: MessageEvent<ParseWorkerRequest>) => {
  const msg = event.data;
  if (!msg || msg.type !== "parse") return;

  try {
    const result = await parseAnalyticsBuffer(
      msg.buffer,
      msg.fileName,
      msg.sourceType,
      (p) => {
        const progress: ParseWorkerProgress = {
          type: "progress",
          phase: p.phase,
          percent: p.percent,
          detail: p.detail,
        };
        (self as DedicatedWorkerGlobalScope).postMessage(progress);
      }
    );
    const success: ParseWorkerSuccess = { type: "result", result };
    (self as DedicatedWorkerGlobalScope).postMessage(success);
  } catch (err) {
    const failure: ParseWorkerFailure = {
      type: "error",
      message:
        err instanceof Error ? err.message : "Unknown parser error",
      code: err instanceof AnalyticsParserError ? err.code : "unknown",
    };
    (self as DedicatedWorkerGlobalScope).postMessage(failure);
  }
};
