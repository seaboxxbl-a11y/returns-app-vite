/** Min time from operation start before showing success UI (only pads fast completions). */
export const SUCCESS_FEEDBACK_MIN_MS = 500;

export function msUntilSuccessFeedback(startedAt: number): number {
  return Math.max(0, SUCCESS_FEEDBACK_MIN_MS - (Date.now() - startedAt));
}
