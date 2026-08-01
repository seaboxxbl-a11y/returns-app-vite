/**
 * Insights history — localStorage (Sprint A9).
 */

import type { InsightsHistoryEntry } from "../../models/insights/InsightsHistory";
import type { InsightsRequest } from "../../models/insights/InsightsRequest";
import type { Conversation, ConversationMessage } from "../../models/insights/Conversation";

const HISTORY_KEY = "ax_insights_history_v1";
const CONVO_KEY = "ax_insights_conversation_v1";
const MAX = 50;

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function listInsightsHistory(): InsightsHistoryEntry[] {
  return read<InsightsHistoryEntry[]>(HISTORY_KEY, []).sort((a, b) =>
    b.ranAt.localeCompare(a.ranAt)
  );
}

export function pushInsightsHistory(input: {
  question: string;
  summaryText: string;
  request: InsightsRequest;
  usingDemoData?: boolean;
}): InsightsHistoryEntry {
  const entry: InsightsHistoryEntry = {
    id: uid("ih"),
    question: input.question,
    ranAt: new Date().toISOString(),
    summaryText: input.summaryText,
    usingDemoData: input.usingDemoData,
    request: input.request,
  };
  write(HISTORY_KEY, [entry, ...listInsightsHistory()].slice(0, MAX));
  return entry;
}

export function clearInsightsHistory(): void {
  write(HISTORY_KEY, []);
}

export function loadConversation(): Conversation {
  const existing = read<Conversation | null>(CONVO_KEY, null);
  if (existing?.messages) return existing;
  const now = new Date().toISOString();
  return {
    id: uid("convo"),
    title: "Seaboxx Insights",
    messages: [],
    updatedAt: now,
  };
}

export function saveConversation(conversation: Conversation): void {
  write(CONVO_KEY, { ...conversation, updatedAt: new Date().toISOString() });
}

export function appendConversationMessage(
  message: Omit<ConversationMessage, "id" | "createdAt"> & {
    id?: string;
    createdAt?: string;
  }
): Conversation {
  const convo = loadConversation();
  const next: ConversationMessage = {
    id: message.id ?? uid("msg"),
    role: message.role,
    text: message.text,
    createdAt: message.createdAt ?? new Date().toISOString(),
    responseId: message.responseId,
  };
  convo.messages.push(next);
  convo.updatedAt = next.createdAt;
  saveConversation(convo);
  return convo;
}

export function clearConversation(): Conversation {
  const empty: Conversation = {
    id: uid("convo"),
    title: "Seaboxx Insights",
    messages: [],
    updatedAt: new Date().toISOString(),
  };
  saveConversation(empty);
  return empty;
}
