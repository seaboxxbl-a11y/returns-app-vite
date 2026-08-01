/**
 * Import logger (Sprint A4) — console + structured events.
 */

export type ImportLogLevel = "info" | "warn" | "error";

export type ImportLogEvent = {
  level: ImportLogLevel;
  message: string;
  at: string;
  meta?: Record<string, unknown>;
};

const buffer: ImportLogEvent[] = [];

export function importLog(
  level: ImportLogLevel,
  message: string,
  meta?: Record<string, unknown>
): void {
  const event: ImportLogEvent = {
    level,
    message,
    at: new Date().toISOString(),
    meta,
  };
  buffer.push(event);
  if (buffer.length > 500) buffer.shift();
  if (level === "error") console.error("[ax-import]", message, meta);
  else if (level === "warn") console.warn("[ax-import]", message, meta);
  else console.info("[ax-import]", message, meta);
}

export function getImportLogs(): ImportLogEvent[] {
  return [...buffer];
}

export function clearImportLogs(): void {
  buffer.length = 0;
}
