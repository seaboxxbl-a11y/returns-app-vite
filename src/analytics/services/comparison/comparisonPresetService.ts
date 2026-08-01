/**
 * Built-in comparison presets (Sprint A7).
 */

import {
  BUILTIN_COMPARISON_PRESETS,
  type ComparisonPreset,
} from "../../models/comparison/ComparisonPreset";
import { cloneComparisonRequest } from "./comparisonSerializer";

export function listComparisonPresets(): ComparisonPreset[] {
  return BUILTIN_COMPARISON_PRESETS.map((p) => ({
    ...p,
    request: cloneComparisonRequest(p.request),
  }));
}

export function getComparisonPreset(id: string): ComparisonPreset | null {
  const found = BUILTIN_COMPARISON_PRESETS.find((p) => p.id === id);
  if (!found) return null;
  return {
    ...found,
    request: cloneComparisonRequest(found.request),
  };
}
