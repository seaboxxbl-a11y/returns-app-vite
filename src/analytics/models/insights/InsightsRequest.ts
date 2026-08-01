import type { BusinessQuestion } from "./BusinessQuestion";

export type InsightsRequest = {
  question: BusinessQuestion;
  generatedBy?: string;
};
