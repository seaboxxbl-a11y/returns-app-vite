/**
 * Comparison Studio period definitions (Sprint A7).
 */

export type ComparisonPeriodPreset =
  | "today"
  | "yesterday"
  | "thisWeek"
  | "lastWeek"
  | "thisMonth"
  | "lastMonth"
  | "thisQuarter"
  | "lastQuarter"
  | "thisYear"
  | "lastYear"
  | "custom"
  | "multipleMonths"
  | "groupedMonths"
  | "groupedYears";

export type ComparisonPeriod = {
  preset: ComparisonPeriodPreset;
  /** ISO date YYYY-MM-DD — required when preset is custom. */
  dateFrom?: string | null;
  dateTo?: string | null;
  /** Optional month keys YYYY-MM for multipleMonths / groupedMonths. */
  months?: string[];
  /** Optional year keys YYYY for groupedYears. */
  years?: number[];
  label?: string;
};

export const COMPARISON_PERIOD_PRESETS: {
  id: ComparisonPeriodPreset;
  label: string;
}[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "thisWeek", label: "This Week" },
  { id: "lastWeek", label: "Last Week" },
  { id: "thisMonth", label: "This Month" },
  { id: "lastMonth", label: "Last Month" },
  { id: "thisQuarter", label: "This Quarter" },
  { id: "lastQuarter", label: "Last Quarter" },
  { id: "thisYear", label: "This Year" },
  { id: "lastYear", label: "Last Year" },
  { id: "custom", label: "Custom Date Range" },
  { id: "multipleMonths", label: "Multiple Months" },
  { id: "groupedMonths", label: "Grouped Months" },
  { id: "groupedYears", label: "Grouped Years" },
];
