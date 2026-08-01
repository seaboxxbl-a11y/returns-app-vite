import type { BusinessIntent } from "./BusinessIntent";
import type { ExtractedEntity } from "./ExtractedEntity";
import type { ResolvedFilter } from "./ResolvedFilter";

export type ConversationMessage = {
  id: string;
  role: "user" | "assistant" | "system";
  text: string;
  createdAt: string;
  responseId?: string;
};

export type Conversation = {
  id: string;
  title: string;
  messages: ConversationMessage[];
  updatedAt: string;
};

/** Pluggable parser contract — local today, AI later without UI changes. */
export type InsightsParserResult = {
  intent: BusinessIntent;
  entities: ExtractedEntity[];
  filters: ResolvedFilter;
};

export type InsightsParser = {
  parse(question: string): InsightsParserResult | Promise<InsightsParserResult>;
};
