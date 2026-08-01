/**
 * Saved favourite comparisons (Sprint A7).
 */

import type { ComparisonRequest } from "./ComparisonRequest";

export type ComparisonFavourite = {
  id: string;
  name: string;
  request: ComparisonRequest;
  createdAt: string;
  updatedAt: string;
  pinned?: boolean;
};
