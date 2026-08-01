/**
 * Question validation (Sprint A9).
 */

export type QuestionValidation = {
  ok: boolean;
  message?: string;
};

export function validateBusinessQuestion(text: string): QuestionValidation {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, message: "Enter a business question." };
  }
  if (trimmed.length < 3) {
    return { ok: false, message: "Question is too short." };
  }
  if (trimmed.length > 500) {
    return { ok: false, message: "Question is too long (max 500 characters)." };
  }
  return { ok: true };
}
