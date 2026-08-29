import { isValidIsoDate, parseIsoDate } from "./dueDateCalculator";

export type DueDateHintKind = "dueToday" | "dueInDays" | "overdueDays";

export type DueDateHint = {
  kind: DueDateHintKind;
  days: number;
};

/** Informational due-date hint only — never used to set urgency. */
export function computeDueDateHint(
  dueDate: string | null | undefined,
  today: Date = new Date()
): DueDateHint | null {
  if (!dueDate || !isValidIsoDate(dueDate)) return null;

  const due = parseIsoDate(dueDate);
  if (!due) return null;

  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const diffDays = Math.round((end.getTime() - start.getTime()) / 86_400_000);

  if (diffDays === 0) return { kind: "dueToday", days: 0 };
  if (diffDays > 0) return { kind: "dueInDays", days: diffDays };
  return { kind: "overdueDays", days: Math.abs(diffDays) };
}
