import { useState } from "react";

export type DocumentFormValues = {
  type: "INVOICE" | "CREDIT_NOTE";
  invoiceNumber: string;
  date: string;
  dueDate: string;
  creditDaysOverride: string;
  currency: string;
  amount: number;
  paid: number;
  balance: number;
  exchangeRateAtInvoice: number;
  status: "Paid" | "Partial" | "Unpaid" | "Overdue";
  notes: string;
};

type DocumentFormProps = {
  onSubmit: (values: DocumentFormValues) => void;
  actionLabel?: "invoice" | "credit";
  onCancel?: () => void;
  defaultCurrency?: string;
};

export default function DocumentForm({
  onSubmit,
  actionLabel = "invoice",
  onCancel,
  defaultCurrency = "MUR",
}: DocumentFormProps) {
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [date, setDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [creditDaysOverride, setCreditDaysOverride] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency);
  const [amount, setAmount] = useState("");
  const [paid, setPaid] = useState("0");
  const [exchangeRateAtInvoice, setExchangeRateAtInvoice] = useState("1");
  const [notes, setNotes] = useState("");

  const getStatus = (balanceValue: number, paidValue: number, dueDateValue: string) => {
    if (balanceValue === 0) return "Paid";
    if (balanceValue > 0 && paidValue > 0) return "Partial";
    if (dueDateValue && new Date().getTime() > new Date(`${dueDateValue}T23:59:59`).getTime() && balanceValue > 0) {
      return "Overdue";
    }
    return "Unpaid";
  };

  const reset = () => {
    setInvoiceNumber("");
    setDate("");
    setDueDate("");
    setCreditDaysOverride("");
    setCurrency(defaultCurrency);
    setAmount("");
    setPaid("0");
    setExchangeRateAtInvoice("1");
    setNotes("");
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const amountValue = Number(amount || 0);
        const paidValue = Number(paid || 0);
        const balance = Number((amountValue - paidValue).toFixed(2));
        const status = getStatus(balance, paidValue, dueDate);
        const generatedId = `INV-${String(Math.floor(Math.random() * 10000)).padStart(4, "0")}`;

        onSubmit({
          type: actionLabel === "credit" ? "CREDIT_NOTE" : "INVOICE",
          invoiceNumber: invoiceNumber.trim() || generatedId,
          date,
          dueDate,
          creditDaysOverride,
          currency,
          amount: amountValue,
          paid: paidValue,
          balance,
          exchangeRateAtInvoice: Number(exchangeRateAtInvoice || 1),
          status,
          notes,
        });

        reset();
      }}
      className="rounded-xl bg-white p-6 shadow-sm border border-gray-100 space-y-4"
    >
      <h3 className="text-lg font-semibold text-gray-900">
        {actionLabel === "credit" ? "New Credit Note" : "New Invoice"}
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">Invoice Number</label>
          <input
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            required
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Type</label>
          <input
            value={actionLabel === "credit" ? "CREDIT_NOTE" : "INVOICE"}
            readOnly
            className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-gray-700"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">Invoice Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            required
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Due Date</label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">Credit Days Override</label>
          <input
            type="number"
            min={0}
            value={creditDaysOverride}
            onChange={(e) => setCreditDaysOverride(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Currency</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
            <option value="CHF">CHF</option>
            <option value="MUR">MUR</option>
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Amount</label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">Paid Amount</label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={paid}
            onChange={(e) => setPaid(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Exchange Rate At Invoice</label>
          <input
            type="number"
            min={0}
            step="0.0001"
            value={exchangeRateAtInvoice}
            onChange={(e) => setExchangeRateAtInvoice(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>
      </div>

      <div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Notes</label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            placeholder="Optional"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
          {actionLabel === "credit" ? "Create Credit Note" : "Create Supplier Invoice"}
        </button>
        <button
          type="button"
          onClick={() => {
            reset();
            onCancel?.();
          }}
          className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
