/**
 * Comparison request validation (Sprint A7).
 */

import type { ComparisonRequest } from "../../models/comparison/ComparisonRequest";
import type { ComparisonValidationResult } from "../../models/comparison/ComparisonResult";

function isIsoDate(value: string | null | undefined): boolean {
  if (!value) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00`);
  return !Number.isNaN(d.getTime());
}

export function validateComparisonRequest(
  request: ComparisonRequest | null | undefined
): ComparisonValidationResult {
  const issues: ComparisonValidationResult["issues"] = [];

  if (!request) {
    return { ok: false, issues: [{ field: "request", message: "Comparison is empty." }] };
  }

  if (!request.metrics?.length) {
    issues.push({ field: "metrics", message: "Select at least one metric." });
  }

  if (!request.dimensions?.length) {
    issues.push({ field: "dimensions", message: "Select at least one dimension." });
  }

  if (!request.periodA?.preset) {
    issues.push({ field: "periodA", message: "Primary period is required." });
  }

  if (request.periodA?.preset === "custom") {
    if (!isIsoDate(request.periodA.dateFrom) || !isIsoDate(request.periodA.dateTo)) {
      issues.push({
        field: "periodA",
        message: "Primary custom range needs valid From and To dates.",
      });
    } else if (
      request.periodA.dateFrom &&
      request.periodA.dateTo &&
      request.periodA.dateFrom > request.periodA.dateTo
    ) {
      issues.push({
        field: "periodA",
        message: "Primary From date must be on or before To date.",
      });
    }
  }

  if (
    request.periodA?.preset === "multipleMonths" ||
    request.periodA?.preset === "groupedMonths"
  ) {
    if (!request.periodA.months?.length) {
      issues.push({
        field: "periodA",
        message: "Select at least one month for the primary period.",
      });
    }
  }

  if (request.periodA?.preset === "groupedYears") {
    if (!request.periodA.years?.length) {
      issues.push({
        field: "periodA",
        message: "Select at least one year for the primary period.",
      });
    }
  }

  if (request.mode === "periodVsPeriod") {
    if (!request.periodB?.preset) {
      issues.push({
        field: "periodB",
        message: "Comparison period is required for period vs period.",
      });
    }
    if (request.periodB?.preset === "custom") {
      if (!isIsoDate(request.periodB.dateFrom) || !isIsoDate(request.periodB.dateTo)) {
        issues.push({
          field: "periodB",
          message: "Comparison custom range needs valid From and To dates.",
        });
      } else if (
        request.periodB.dateFrom &&
        request.periodB.dateTo &&
        request.periodB.dateFrom > request.periodB.dateTo
      ) {
        issues.push({
          field: "periodB",
          message: "Comparison From date must be on or before To date.",
        });
      }
    }
  }

  if (
    request.mode === "entityVsEntity" ||
    request.mode === "selectionVsSelection"
  ) {
    const a = request.filtersA ?? {};
    const b = request.filtersB ?? {};
    const aHas =
      (a.customers?.length ?? 0) +
        (a.customerCodes?.length ?? 0) +
        (a.suppliers?.length ?? 0) +
        (a.products?.length ?? 0) +
        (a.productCodes?.length ?? 0) +
        (a.brands?.length ?? 0) +
        (a.collections?.length ?? 0) +
        (a.salespersons?.length ?? 0) >
      0;
    const bHas =
      (b.customers?.length ?? 0) +
        (b.customerCodes?.length ?? 0) +
        (b.suppliers?.length ?? 0) +
        (b.products?.length ?? 0) +
        (b.productCodes?.length ?? 0) +
        (b.brands?.length ?? 0) +
        (b.collections?.length ?? 0) +
        (b.salespersons?.length ?? 0) >
      0;
    if (!aHas || !bHas) {
      issues.push({
        field: "filters",
        message: "Both sides need at least one entity or selection filter.",
      });
    }
  }

  return { ok: issues.length === 0, issues };
}
