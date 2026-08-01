import type { AnalyticsQuery, AnalyticsResult } from "../../services/query/queryTypes";
import type { ReportExportModel } from "../reports/ReportResult";
import type { BusinessIntent } from "./BusinessIntent";
import type { ExtractedEntity } from "./ExtractedEntity";
import type { InsightCard } from "./InsightCard";
import type { InsightsRequest } from "./InsightsRequest";
import type { ResolvedFilter } from "./ResolvedFilter";

export type InsightsResponse = {
  request: InsightsRequest;
  intent: BusinessIntent;
  entities: ExtractedEntity[];
  filters: ResolvedFilter;
  analyticsQuery: AnalyticsQuery;
  engineResult: AnalyticsResult;
  cards: InsightCard[];
  summaryText: string;
  usingDemoData: boolean;
  ranAt: string;
  exportModel: ReportExportModel;
};
