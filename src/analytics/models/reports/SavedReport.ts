/**
 * Saved report / favourite (Sprint A8).
 */

import type { ReportDefinition } from "./ReportDefinition";

export type SavedReport = {
  id: string;
  name: string;
  definition: ReportDefinition;
  favourite?: boolean;
  createdAt: string;
  updatedAt: string;
};
