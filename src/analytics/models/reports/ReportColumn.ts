/**
 * Report column definition (Sprint A8).
 */

import type { ReportMetricId } from "./ReportMetric";

export type ReportColumnKind = "group" | "metric" | "label";

export type ReportColumn = {
  id: string;
  label: string;
  kind: ReportColumnKind;
  /** Metric id when kind is metric. */
  metricId?: ReportMetricId;
  /** Group field key when kind is group. */
  groupKey?: string;
  visible: boolean;
  width?: number;
  align?: "left" | "right" | "center";
};
