/**
 * Export formatting helpers — display only, no business math.
 */

import type { ExportColumnFormat } from "../models/ExportTypes";

export function safeFileName(name: string, ext: string): string {
  const base = name
    .trim()
    .replace(/[^\w\-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 80);
  const cleanExt = ext.replace(/^\./, "");
  return `${base || "export"}.${cleanExt}`;
}

export function formatExportCell(
  value: string | number | boolean | null | undefined,
  format: ExportColumnFormat = "text"
): string {
  if (value == null || value === "") return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";

  if (format === "currency" && typeof value === "number") {
    return new Intl.NumberFormat("en-MU", {
      style: "currency",
      currency: "MUR",
      maximumFractionDigits: 2,
    }).format(value);
  }
  if (format === "percent" && typeof value === "number") {
    return `${value.toFixed(2)}%`;
  }
  if (format === "integer" && typeof value === "number") {
    return new Intl.NumberFormat("en-MU", { maximumFractionDigits: 0 }).format(value);
  }
  if (format === "number" && typeof value === "number") {
    return new Intl.NumberFormat("en-MU", { maximumFractionDigits: 2 }).format(value);
  }
  if (format === "date") {
    return String(value);
  }
  return String(value);
}

export function isNumericFormat(format?: ExportColumnFormat): boolean {
  return format === "number" || format === "currency" || format === "percent" || format === "integer";
}

export function guessOrientation(
  columnCount: number,
  preferred?: "portrait" | "landscape" | "auto"
): "portrait" | "landscape" {
  if (preferred === "portrait" || preferred === "landscape") return preferred;
  return columnCount > 6 ? "landscape" : "portrait";
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function formatTimestamp(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleString("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
