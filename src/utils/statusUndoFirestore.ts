import { serverTimestamp } from "firebase/firestore";

/** Call immediately before any Firestore `status` change to allow one-step undo. */
export function statusUndoFieldsBeforeTransition(
  currentStatus: unknown,
  actorEmail: string | null | undefined
): Record<string, unknown> {
  const prev =
    typeof currentStatus === "string"
      ? currentStatus
      : String(currentStatus ?? "");
  return {
    statusUndoPrevious: prev,
    statusUndoPreviousAt: serverTimestamp(),
    statusUndoPreviousBy: actorEmail ?? null,
  };
}

/** Entry for `undoAuditLog` arrayUnion after a successful revert. */
export function undoAuditEntry(
  previousStatus: string,
  newStatus: string,
  reversedBy: string | null | undefined
): Record<string, unknown> {
  return {
    reversedBy: reversedBy ?? null,
    reversedAt: serverTimestamp(),
    previousStatus,
    newStatus,
  };
}
