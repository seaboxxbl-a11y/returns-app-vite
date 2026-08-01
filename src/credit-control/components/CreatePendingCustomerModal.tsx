/**
 * Confirm creating / appending a Pending Customer from Relevé fields (Sprint 3.5.1).
 * Customer-centric: one cc_pendingCustomers doc per name; invoice is appended.
 */

import { useState } from "react";
import type {
  ReleveCompteMatchRow,
  ReleveManualResolution,
} from "../types/releveCompteImport";
import { createPendingCustomerFromMatchRow } from "../services/pendingCustomerService";

type CreatePendingCustomerModalProps = {
  open: boolean;
  invoice: ReleveCompteMatchRow | null;
  onClose: () => void;
  onCreated: (resolution: ReleveManualResolution) => void;
};

export default function CreatePendingCustomerModal({
  open,
  invoice,
  onClose,
  onCreated,
}: CreatePendingCustomerModalProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || !invoice) return null;

  const handleConfirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const { pending } = await createPendingCustomerFromMatchRow(invoice);
      onCreated({
        kind: "pending_customer",
        invoiceNumber: invoice.invoiceNumber,
        rowNumber: invoice.rowNumber,
        pendingCustomerId: pending.id,
        customerName: pending.customerName,
        documentType: invoice.documentType,
        amount: invoice.amount,
        dueDate: invoice.dueDate,
      });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Failed to create pending customer. Check Firestore permissions for cc_pendingCustomers."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-pending-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-gray-100 px-5 py-4">
          <h3
            id="create-pending-title"
            className="text-base font-semibold text-gray-900"
          >
            Create Pending Customer
          </h3>
          <p className="mt-1 text-sm text-gray-600">
            One pending record per customer name. If this name already exists,
            this invoice is appended — no duplicate customer document.
          </p>
        </div>

        <div className="space-y-2 px-5 py-4 text-sm">
          <dl className="grid grid-cols-2 gap-2">
            <div>
              <dt className="text-gray-500">Invoice Number</dt>
              <dd className="font-medium text-gray-900">
                {invoice.invoiceNumber || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Customer Name</dt>
              <dd className="font-medium text-gray-900">
                {invoice.customerName || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Document Type</dt>
              <dd className="font-medium text-gray-900">
                {invoice.documentType || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Amount</dt>
              <dd className="font-medium text-gray-900 tabular-nums">
                {Number.isFinite(invoice.amount)
                  ? invoice.amount.toLocaleString()
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Due Date</dt>
              <dd className="font-medium text-gray-900">
                {invoice.dueDate || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Status</dt>
              <dd className="font-medium text-amber-800">Pending</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-gray-500">Pending Reason</dt>
              <dd className="font-medium text-gray-900">
                Missing from Canal de Vente
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-gray-500">Reference Source</dt>
              <dd className="font-medium text-gray-900">Relevé Compte</dd>
            </div>
          </dl>
          <p className="pt-2 text-xs text-gray-500">
            Client Code, Salesperson, Category, BRN, VAT, credit terms, and
            address stay empty. Stored in{" "}
            <code className="text-xs">cc_pendingCustomers</code> only.
          </p>
          {error && <p className="text-sm text-red-700">{error}</p>}
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={busy}
            className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
          >
            {busy ? "Saving…" : "Create Pending Customer"}
          </button>
        </div>
      </div>
    </div>
  );
}
