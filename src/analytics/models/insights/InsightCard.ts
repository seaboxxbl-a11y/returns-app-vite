export type InsightCard = {
  id: string;
  title: string;
  value: string;
  subtitle?: string;
  tone?: "neutral" | "positive" | "negative" | "accent";
};
