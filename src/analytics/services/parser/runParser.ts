/**
 * Run Analytics parser in a Web Worker with main-thread fallback (Sprint A3).
 */

import type { AnalyticsImportSourceType } from "../../models/import";
import type { ParserResult } from "../../models/parser";
import { readFileAsArrayBuffer } from "./excelLoader";
import { parseAnalyticsWorkbook, type ParseProgress } from "./parsePipeline";
import { AnalyticsParserError } from "./parserErrors";
import type {
  ParseWorkerFailure,
  ParseWorkerProgress,
  ParseWorkerRequest,
  ParseWorkerSuccess,
} from "./parse.worker";

export async function runAnalyticsParser(
  file: File,
  sourceType: AnalyticsImportSourceType,
  onProgress?: (p: ParseProgress) => void
): Promise<ParserResult> {
  try {
    return await runInWorker(file, sourceType, onProgress);
  } catch {
    // Fallback — still chunked on main thread
    return parseAnalyticsWorkbook(file, sourceType, onProgress);
  }
}

async function runInWorker(
  file: File,
  sourceType: AnalyticsImportSourceType,
  onProgress?: (p: ParseProgress) => void
): Promise<ParserResult> {
  const buffer = await readFileAsArrayBuffer(file);

  return new Promise<ParserResult>((resolve, reject) => {
    const worker = new Worker(
      new URL("./parse.worker.ts", import.meta.url),
      { type: "module" }
    );

    const cleanup = () => {
      worker.terminate();
    };

    worker.onmessage = (
      event: MessageEvent<
        ParseWorkerProgress | ParseWorkerSuccess | ParseWorkerFailure
      >
    ) => {
      const data = event.data;
      if (data.type === "progress") {
        onProgress?.({
          phase: data.phase,
          percent: data.percent,
          detail: data.detail,
        });
        return;
      }
      if (data.type === "result") {
        cleanup();
        resolve(data.result);
        return;
      }
      if (data.type === "error") {
        cleanup();
        reject(new AnalyticsParserError(data.message, data.code as never));
      }
    };

    worker.onerror = (err) => {
      cleanup();
      reject(err);
    };

    const request: ParseWorkerRequest = {
      type: "parse",
      buffer,
      fileName: file.name,
      sourceType,
    };
    worker.postMessage(request, [buffer]);
  });
}
