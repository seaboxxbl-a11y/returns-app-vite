/**
 * Comparison run history (Sprint A7).
 */

import type { ComparisonRequest } from "./ComparisonRequest";

export type ComparisonHistoryEntry = {
  id: string;
  name: string;
  request: ComparisonRequest;
  ranAt: string;
  usingDemoData?: boolean;
  durationMs?: number;
};
