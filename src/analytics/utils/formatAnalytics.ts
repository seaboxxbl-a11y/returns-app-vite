/**
 * Single Analytics number-formatting utility.
 * Monetary → Rs 1,234,567.89 · Percent → 45.27% · Qty → 12,456 bottles
 */

const RS = new Intl.NumberFormat("en-MU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INT = new Intl.NumberFormat("en-MU", {
  maximumFractionDigits: 0,
});

const QTY = new Intl.NumberFormat("en-MU", {
  maximumFractionDigits: 0,
});

const PCT = new Intl.NumberFormat("en-MU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export type AnalyticsFormatKind =
  | "currency"
  | "percent"
  | "quantity"
  | "integer"
  | "number";

export function formatRs(value: number | null | undefined): string {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return `Rs ${RS.format(n)}`;
}

export function formatPercent(value: number | null | undefined): string {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return `${PCT.format(n)}%`;
}

export function formatQuantity(
  value: number | null | undefined,
  unit = "bottles"
): string {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return `${QTY.format(Math.round(n))} ${unit}`;
}

export function formatInteger(value: number | null | undefined): string {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return INT.format(Math.round(n));
}

export function formatNumber(
  value: number | null | undefined,
  fractionDigits = 2
): string {
  const n = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return n.toLocaleString("en-MU", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/** Format by Analytics KPI / chart metric format kind. */
export function formatAnalyticsValue(
  value: number | null | undefined,
  kind: AnalyticsFormatKind
): string {
  switch (kind) {
    case "currency":
      return formatRs(value);
    case "percent":
      return formatPercent(value);
    case "quantity":
      return formatQuantity(value);
    case "integer":
      return formatInteger(value);
    default:
      return formatNumber(value, 2);
  }
}
