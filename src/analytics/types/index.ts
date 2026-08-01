/**
 * Analytics shared types (Sprint A1).
 */

export type { AnalyticsDomainId, AnalyticsDomainMeta } from "./domains";

/** ISO date string (YYYY-MM-DD) or empty when unknown. */
export type IsoDateString = string;

/** ISO datetime string or empty when unknown. */
export type IsoDateTimeString = string;

/** Monetary amount as number — formatting is a future concern. */
export type MoneyAmount = number;

/** Quantity as number. */
export type Quantity = number;
