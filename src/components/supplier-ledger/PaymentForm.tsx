import { useState } from "react";

export type PaymentFormValues = {
  reference: string;
  date: string;
  bank: "MCB" | "ABSA" | "AFRASIA" | "SBM" | "IMPORT LOAN" | "OTHER";
  bankComment: string;
  currency: "EUR" | "USD" | "CHF" | "MUR";
  exchangeRateAtPayment: number;
  totalAmount: number;
  notes: string;
};

type PaymentFormProps = {
  onContinue: (values: PaymentFormValues) => void;
  onCancel: () => void;
};

export default function PaymentForm({ onContinue, onCancel }: PaymentFormProps) {
  const [reference, setReference] = useState("");
  const [date, setDate] = useState("");
  const [bank, setBank] = useState<PaymentFormValues["bank"]>("MCB");
  const [bankComment, setBankComment] = useState("");
  const [currency, setCurrency] = useState<PaymentFormValues["currency"]>("MUR");
  const [exchangeRateAtPayment, setExchangeRateAtPayment] = useState("1");
  const [totalAmount, setTotalAmount] = useState("");
  const [notes, setNotes] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onContinue({
          reference: reference.trim(),
          date,
          bank,
          bankComment: bank === "OTHER" ? bankComment.trim() : "",
          currency,
          exchangeRateAtPayment: Number(exchangeRateAtPayment || 1),
          totalAmount: Number(totalAmount || 0),
          notes: notes.trim(),
        });
      }}
      className="rounded-xl bg-white p-6 shadow-sm border border-gray-100 space-y-4"
    >
      <h3 className="text-lg font-semibold text-gray-900">New Payment</h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">Payment Reference</label>
          <input
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            required
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Payment Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-sm text-gray-600 mb-1">Bank</label>
          <select
            value={bank}
            onChange={(e) => setBank(e.target.value as PaymentFormValues["bank"])}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="MCB">MCB</option>
            <option value="ABSA">ABSA</option>
            <option value="AFRASIA">AFRASIA</option>
            <option value="SBM">SBM</option>
            <option value="IMPORT LOAN">IMPORT LOAN</option>
            <option value="OTHER">OTHER</option>
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Currency</label>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as PaymentFormValues["currency"])}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          >
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
            <option value="CHF">CHF</option>
            <option value="MUR">MUR</option>
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Exchange Rate At Payment</label>
          <input
            type="number"
            min={0}
            step="0.0001"
            value={exchangeRateAtPayment}
            onChange={(e) => setExchangeRateAtPayment(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Total Amount</label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={totalAmount}
            onChange={(e) => setTotalAmount(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            required
          />
        </div>
      </div>

      {bank === "OTHER" && (
        <div>
          <label className="block text-sm text-gray-600 mb-1">Bank Comment</label>
          <input
            value={bankComment}
            onChange={(e) => setBankComment(e.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            placeholder="Enter bank details/comment"
          />
        </div>
      )}

      <div>
        <label className="block text-sm text-gray-600 mb-1">Notes</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-lg border border-gray-300 px-3 py-2"
          rows={3}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
          Continue to Allocation
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
