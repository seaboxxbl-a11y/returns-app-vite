import type { InsightsRequest } from "./InsightsRequest";

export type InsightsHistoryEntry = {
  id: string;
  question: string;
  ranAt: string;
  summaryText: string;
  usingDemoData?: boolean;
  request: InsightsRequest;
};
