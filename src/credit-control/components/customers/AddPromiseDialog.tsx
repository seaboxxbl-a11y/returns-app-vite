/**
 * Add Promise To Pay dialog (Sprint 11).
 */

import { useEffect, useState } from "react";
import { validatePromiseInput } from "../../services/paymentPromiseService";

type AddPromiseDialogProps = {
  open: boolean;
  onClose: () => void;
  saving: boolean;
  invoiceOptions: string[];
  onSave: (input: {
    promiseDate: string;
    promiseAmount: number;
    invoiceNumbers: string[];
    contactPerson: string;
    notes: string;
  }) => Promise<void>;
};

export default function AddPromiseDialog({
  open,
  onClose,
  saving,
  invoiceOptions,
  onSave,
}: AddPromiseDialogProps) {
  const [promiseDate, setPromiseDate] = useState("");
  const [promiseAmount, setPromiseAmount] = useState("");
  const [selectedInvoices, setSelectedInvoices] = useState<string[]>([]);
  const [contactPerson, setContactPerson] = useState("");
  const [notes, setNotes] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPromiseDate("");
    setPromiseAmount("");
    setSelectedInvoices([]);
    setContactPerson("");
    setNotes("");
    setLocalError(null);
  }, [open]);

  if (!open) return null;

  const toggleInvoice = (n: string) => {
    setSelectedInvoices((prev) =>
      prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]
    );
  };

  const handleSave = async () => {
    setLocalError(null);
    const amount = Number(promiseAmount);
    const err = validatePromiseInput({
      promiseDate,
      promiseAmount: amount,
    });
    if (err) {
      setLocalError(err);
      return;
    }
    try {
      await onSave({
        promiseDate,
        promiseAmount: amount,
        invoiceNumbers: selectedInvoices,
        contactPerson: contactPerson.trim(),
        notes: notes.trim(),
      });
      onClose();
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Save failed.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl">
        <h3 className="text-lg font-semibold text-gray-900">Add Promise To Pay</h3>
        <p className="mt-1 text-xs text-gray-500">
          Writes to <code className="text-xs">cc_paymentPromises</code> only —
          invoices are never modified.
        </p>

        <div className="mt-4 space-y-3">
          <label className="block text-sm">
            <span className="text-gray-500">Promise Date</span>
            <input
              type="date"
              value={promiseDate}
              onChange={(e) => setPromiseDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
            />
          </label>

          <label className="block text-sm">
            <span className="text-gray-500">Promise Amount</span>
            <input
              type="number"
              min={0.01}
              step="0.01"
              value={promiseAmount}
              onChange={(e) => setPromiseAmount(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
            />
          </label>

          <fieldset className="block text-sm">
            <legend className="text-gray-500">Invoice Selection (optional)</legend>
            <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-gray-100 p-2">
              {invoiceOptions.length === 0 ? (
                <p className="text-xs text-gray-400">No invoices available.</p>
              ) : (
                invoiceOptions.map((n) => (
                  <label
                    key={n}
                    className="flex items-center gap-2 text-sm text-gray-800"
                  >
                    <input
                      type="checkbox"
                      checked={selectedInvoices.includes(n)}
                      onChange={() => toggleInvoice(n)}
                    />
                    {n}
                  </label>
                ))
              )}
            </div>
          </fieldset>

          <label className="block text-sm">
            <span className="text-gray-500">Contact Person</span>
            <input
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
            />
          </label>

          <label className="block text-sm">
            <span className="text-gray-500">Notes</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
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
