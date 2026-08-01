/**
 * Collection model (Sprint A1). Models only.
 */

export type AnalyticsCollection = {
  /** Unique key: Collection Name. */
  collectionName: string;
  brandName?: string | null;
  isActive?: boolean;
};
