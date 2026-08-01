/**
 * Global Activity Timeline models (Sprint C2).
 * Read-only timeline entries derived from platform events.
 */

import type { PlatformModuleId } from "../../platform/models/PlatformEvent";

export type ActivitySeverity =
  | "information"
  | "success"
  | "warning"
  | "critical"
  | "system";

export type ActivityModule =
  | PlatformModuleId
  | "creditControl"
  | "payments"
  | "deliveries"
  | "returns"
  | "accountant"
  | "analytics"
  | "platform";

export type ActivityTimelineEntry = {
  activityId: string;
  platformEventId: string;
  timestamp: string;
  module: ActivityModule;
  event: string;
  title: string;
  description: string;
  customer: string | null;
  invoice: string | null;
  performedBy: string | null;
  referenceId: string | null;
  severity: ActivitySeverity;
  metadata: Record<string, string | number | boolean | null>;
};

export type ActivityDatePreset =
  | "today"
  | "yesterday"
  | "thisWeek"
  | "thisMonth"
  | "all";

export type ActivityTimelineFilters = {
  preset?: ActivityDatePreset;
  module?: ActivityModule | null;
  customer?: string | null;
  invoice?: string | null;
  user?: string | null;
  severity?: ActivitySeverity | null;
  searchText?: string | null;
  dateFrom?: string | null;
  dateTo?: string | null;
};

export type ActivityTimelineQueryResult = {
  items: ActivityTimelineEntry[];
  total: number;
  tookMs: number;
  hasMore: boolean;
};

export type ActivityTimelineListener = (entry: ActivityTimelineEntry) => void;
export type ActivityUnsubscribe = () => void;
