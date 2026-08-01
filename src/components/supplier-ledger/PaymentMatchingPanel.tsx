import { useMemo, useState } from "react";
import { saveAllocations } from "../../services/allocationService";

type InvoiceItem = {
  id: string;
  supplierId: string;
  invoiceNumber: string;
  date: string;
  amount: number;
};

type PaymentAllocationItem = {
  supplierId: string;
  invoiceId: string;
  allocatedAmount: number;
};

type PaymentItem = {
  id: string;
  reference: string;
  date: string;
  totalAmount: number;
  status?: "ACTIVE" | "REVERSED";
  allocations: PaymentAllocationItem[];
};

type LocalAllocation = {
  invoiceId: string;
  paymentId: string;
  amount: number;
};

type PaymentMatchingPanelProps = {
  selectedSupplierId: string;
  invoices: InvoiceItem[];
  payments: PaymentItem[];
  onClose: () => void;
  onSaved?: () => void | Promise<void>;
};

export default function PaymentMatchingPanel({
  selectedSupplierId,
  invoices,
  payments,
  onClose,
  onSaved,
}: PaymentMatchingPanelProps) {
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>("");
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>("");
  const [allocateAmount, setAllocateAmount] = useState<string>("");
  const [localAllocations, setLocalAllocations] = useState<LocalAllocation[]>([]);
  const [error, setError] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const supplierInvoices = useMemo(
    () => invoices.filter((invoice) => invoice.supplierId === selectedSupplierId),
    [invoices, selectedSupplierId]
  );

  const activePayments = useMemo(
    () => payments.filter((payment) => (payment.status ?? "ACTIVE") === "ACTIVE"),
    [payments]
  );

  const existingAllocatedByInvoice = useMemo(
    () =>
      activePayments.reduce<Record<string, number>>((acc, payment) => {
        payment.allocations.forEach((allocation) => {
          acc[allocation.invoiceId] = (acc[allocation.invoiceId] || 0) + allocation.allocatedAmount;
        });
        return acc;
      }, {}),
    [activePayments]
  );

  const existingAllocatedByPayment = useMemo(
    () =>
      activePayments.reduce<Record<string, number>>((acc, payment) => {
        acc[payment.id] = payment.allocations.reduce(
          (sum, allocation) => sum + allocation.allocatedAmount,
          0
        );
        return acc;
      }, {}),
    [activePayments]
  );

  const localAllocatedByInvoice = useMemo(
    () =>
      localAllocations.reduce<Record<string, number>>((acc, allocation) => {
        acc[allocation.invoiceId] = (acc[allocation.invoiceId] || 0) + allocation.amount;
        return acc;
      }, {}),
    [localAllocations]
  );

  const localAllocatedByPayment = useMemo(
    () =>
      localAllocations.reduce<Record<string, number>>((acc, allocation) => {
        acc[allocation.paymentId] = (acc[allocation.paymentId] || 0) + allocation.amount;
        return acc;
      }, {}),
    [localAllocations]
  );

  const invoiceRemaining = (invoice: InvoiceItem) =>
    Number(
      (
        invoice.amount -
        (existingAllocatedByInvoice[invoice.id] || 0) -
        (localAllocatedByInvoice[invoice.id] || 0)
      ).toFixed(2)
    );

  const paymentRemaining = (payment: PaymentItem) =>
    Number(
      (
        payment.totalAmount -
        (existingAllocatedByPayment[payment.id] || 0) -
        (localAllocatedByPayment[payment.id] || 0)
      ).toFixed(2)
    );

  const unallocatedPayments = activePayments.filter((payment) => paymentRemaining(payment) > 0);
  const unpaidInvoices = supplierInvoices.filter((invoice) => invoiceRemaining(invoice) > 0);

  const assignAllocation = () => {
    setError("");
    if (!selectedInvoiceId || !selectedPaymentId) {
      setError("Select one invoice and one payment.");
      return;
    }
    const amount = Number(allocateAmount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid allocation amount.");
      return;
    }

    const invoice = supplierInvoices.find((i) => i.id === selectedInvoiceId);
    const payment = activePayments.find((p) => p.id === selectedPaymentId);
    if (!invoice || !payment) {
      setError("Selected invoice or payment not found.");
      return;
    }

    const maxAllocatable = Math.min(invoiceRemaining(invoice), paymentRemaining(payment));
    if (amount > maxAllocatable) {
      setError("Allocation cannot exceed remaining invoice/payment amount.");
      return;
    }

    setLocalAllocations((prev) => [
      ...prev,
      { invoiceId: invoice.id, paymentId: payment.id, amount },
    ]);
    setAllocateAmount("");
  };

  const persistAllocations = async () => {
    if (localAllocations.length === 0) {
      setError("No allocations to save.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await saveAllocations(localAllocations);
      setLocalAllocations([]);
      if (onSaved) {
        await onSaved();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save allocations";
      alert(message);
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-gray-900">Payment Matching (Preview)</h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
        >
          Close
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-gray-100 p-3">
          <h4 className="text-sm font-semibold text-gray-900 mb-2">Unpaid Invoices</h4>
          <div className="space-y-2 max-h-72 overflow-auto">
            {unpaidInvoices.length === 0 ? (
              <p className="text-sm text-gray-500">No unpaid invoices.</p>
            ) : (
              unpaidInvoices.map((invoice) => (
                <button
                  type="button"
                  key={invoice.id}
                  onClick={() => setSelectedInvoiceId(invoice.id)}
                  className={`w-full text-left rounded-lg border px-3 py-2 ${
                    selectedInvoiceId === invoice.id
                      ? "border-blue-400 bg-blue-50"
                      : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <div className="text-sm font-medium text-gray-900">{invoice.invoiceNumber}</div>
                  <div className="text-xs text-gray-600">Date: {invoice.date}</div>
                  <div className="text-xs text-gray-600">Total: {invoice.amount.toLocaleString()}</div>
                  <div className="text-xs text-rose-700">
                    Remaining: {invoiceRemaining(invoice).toLocaleString()}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-lg border border-gray-100 p-3">
          <h4 className="text-sm font-semibold text-gray-900 mb-2">Unallocated Payments</h4>
          <div className="space-y-2 max-h-72 overflow-auto">
            {unallocatedPayments.length === 0 ? (
              <p className="text-sm text-gray-500">No unallocated payments.</p>
            ) : (
              unallocatedPayments.map((payment) => (
                <button
                  type="button"
                  key={payment.id}
                  onClick={() => setSelectedPaymentId(payment.id)}
                  className={`w-full text-left rounded-lg border px-3 py-2 ${
                    selectedPaymentId === payment.id
                      ? "border-blue-400 bg-blue-50"
                      : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <div className="text-sm font-medium text-gray-900">{payment.reference}</div>
                  <div className="text-xs text-gray-600">Date: {payment.date}</div>
                  <div className="text-xs text-gray-600">Total: {payment.totalAmount.toLocaleString()}</div>
                  <div className="text-xs text-emerald-700">
                    Unallocated: {paymentRemaining(payment).toLocaleString()}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-gray-100 p-3">
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="block text-xs text-gray-600 mb-1">Allocate Amount</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={allocateAmount}
              onChange={(e) => setAllocateAmount(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={assignAllocation}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Assign
          </button>
        </div>
        {error ? <p className="mt-2 text-sm text-rose-700">{error}</p> : null}
      </div>

      <div className="rounded-lg border border-gray-100 p-3">
        <h4 className="text-sm font-semibold text-gray-900 mb-2">Local Allocation Preview</h4>
        {localAllocations.length === 0 ? (
          <p className="text-sm text-gray-500">No local allocations yet.</p>
        ) : (
          <div className="space-y-1 text-sm text-gray-700">
            {localAllocations.map((allocation, idx) => (
              <div key={`${allocation.invoiceId}-${allocation.paymentId}-${idx}`}>
                Invoice {allocation.invoiceId} ← Payment {allocation.paymentId}:{" "}
                {allocation.amount.toLocaleString()}
              </div>
            ))}
          </div>
        )}
        <div className="mt-3">
          <button
            type="button"
            onClick={() => void persistAllocations()}
            disabled={saving || localAllocations.length === 0}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              saving || localAllocations.length === 0
                ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                : "bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            {saving ? "Saving..." : "Save Allocations"}
          </button>
        </div>
      </div>
    </div>
  );
}
