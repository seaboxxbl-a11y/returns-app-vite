/**
 * Comparison serializer (Sprint A7).
 */

import type { ComparisonRequest } from "../../models/comparison/ComparisonRequest";
import { createEmptyComparisonRequest } from "../../models/comparison/ComparisonRequest";

export function serializeComparisonRequest(request: ComparisonRequest): string {
  return JSON.stringify(request);
}

export function deserializeComparisonRequest(
  raw: string
): ComparisonRequest | null {
  try {
    const parsed = JSON.parse(raw) as ComparisonRequest;
    if (!parsed || typeof parsed !== "object") return null;
    if (!Array.isArray(parsed.metrics) || !Array.isArray(parsed.dimensions)) {
      return null;
    }
    return {
      ...createEmptyComparisonRequest(),
      ...parsed,
      filtersA: parsed.filtersA ?? {},
      filtersB: parsed.filtersB ?? {},
    };
  } catch {
    return null;
  }
}

export function cloneComparisonRequest(
  request: ComparisonRequest
): ComparisonRequest {
  return JSON.parse(JSON.stringify(request)) as ComparisonRequest;
}
