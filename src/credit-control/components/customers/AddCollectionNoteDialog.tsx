/**
 * Add / edit collection note dialog (Sprint 10).
 */

import { useEffect, useState } from "react";
import type { CollectionActivityType } from "../../types/collectionActivities";
import { MANUAL_ACTIVITY_TYPES } from "../../types/collectionActivities";

type AddCollectionNoteDialogProps = {
  open: boolean;
  onClose: () => void;
  invoiceOptions: string[];
  saving: boolean;
  /** When set, dialog edits an existing manual note. */
  initial?: {
    activityId: string;
    activityType: CollectionActivityType;
    note: string;
    invoiceNumber: string | null;
  } | null;
  onSave: (input: {
    activityType: CollectionActivityType;
    note: string;
    invoiceNumber: string | null;
  }) => Promise<void>;
};

export default function AddCollectionNoteDialog({
  open,
  onClose,
  invoiceOptions,
  saving,
  initial,
  onSave,
}: AddCollectionNoteDialogProps) {
  const [activityType, setActivityType] =
    useState<CollectionActivityType>("Manual Note");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [note, setNote] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setActivityType(initial.activityType);
      setInvoiceNumber(initial.invoiceNumber || "");
      setNote(initial.note);
    } else {
      setActivityType("Manual Note");
      setInvoiceNumber("");
      setNote("");
    }
    setLocalError(null);
  }, [open, initial]);

  if (!open) return null;

  const handleSave = async () => {
    setLocalError(null);
    if (!activityType) {
      setLocalError("Activity type is required.");
      return;
    }
    if (!note.trim()) {
      setLocalError("Note is required.");
      return;
    }
    try {
      await onSave({
        activityType,
        note: note.trim(),
        invoiceNumber: invoiceNumber.trim() || null,
      });
      onClose();
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Save failed.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">
          {initial ? "Edit Note" : "Add Note"}
        </h3>
        <p className="mt-1 text-xs text-gray-500">
          Writes to <code className="text-xs">cc_collectionActivities</code>{" "}
          only.
        </p>

        <div className="mt-4 space-y-3">
          <label className="block text-sm">
            <span className="text-gray-500">Activity Type</span>
            <select
              value={activityType}
              onChange={(e) =>
                setActivityType(e.target.value as CollectionActivityType)
              }
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
            >
              {MANUAL_ACTIVITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === "Manual Note" ? "Collection Note" : t}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="text-gray-500">Invoice (optional)</span>
            <select
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
            >
              <option value="">— None —</option>
              {invoiceOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="text-gray-500">Note</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={5}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              placeholder="Describe the collection activity…"
            />
          </label>
        </div>

        {localError && (
          <p className="mt-3 text-sm text-red-700">{localError}</p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-200 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
