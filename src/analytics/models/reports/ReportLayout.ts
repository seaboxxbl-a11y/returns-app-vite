/**
 * Report layout / presentation (Sprint A8).
 */

export type ReportLayout = {
  showHeader: boolean;
  showFooter: boolean;
  showSummaryKpis: boolean;
  showTotals: boolean;
  pageSize: number;
  density: "comfortable" | "compact";
  orientation: "portrait" | "landscape";
  titleOverride?: string | null;
  subtitle?: string | null;
};
