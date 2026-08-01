import { useMemo, useState } from "react";

export type AllocationInvoiceRow = {
  invoiceId: string;
  supplierId: string;
  supplierName: string;
  invoiceNo: string;
  currency: string;
  balance: number;
};

export type PaymentAllocationRow = {
  invoiceId: string;
  supplierId: string;
  allocatedAmount: number;
};

type PaymentAllocationProps = {
  invoices: AllocationInvoiceRow[];
  totalAmount: number;
  currency: string;
  onBack: () => void;
  onSubmit: (allocations: PaymentAllocationRow[]) => void;
};

export default function PaymentAllocation({
  invoices,
  totalAmount,
  currency,
  onBack,
  onSubmit,
}: PaymentAllocationProps) {
  const [allocations, setAllocations] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const eligibleInvoices = useMemo(
    () => invoices.filter((inv) => inv.currency === currency),
    [invoices, currency]
  );

  const allocatedTotal = useMemo(
    () =>
      Object.values(allocations).reduce((sum, val) => {
        const n = Number(val || 0);
        return sum + (Number.isFinite(n) ? n : 0);
      }, 0),
    [allocations]
  );
  const remaining = Number((totalAmount - allocatedTotal).toFixed(2));
  const exceedsTotal = allocatedTotal > totalAmount;

  const submitRows = () => {
    setError("");
    if (allocatedTotal <= 0) {
      setError("Please allocate at least one invoice.");
      return;
    }
    if (exceedsTotal) {
      setError("Allocated amount cannot exceed payment total.");
      return;
    }
    const rows: PaymentAllocationRow[] = eligibleInvoices
      .map((inv) => ({
        invoiceId: inv.invoiceId,
        supplierId: inv.supplierId,
        allocatedAmount: Number(allocations[inv.invoiceId] || 0),
      }))
      .filter((r) => r.allocatedAmount > 0);
    if (rows.length === 0) {
      setError("No allocations available for this payment currency.");
      return;
    }
    onSubmit(rows);
  };

  return (
    <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-100 space-y-4">
      <h3 className="text-lg font-semibold text-gray-900">Allocate Payment</h3>
      <p className="text-sm text-gray-500">
        Payment Currency: <span className="font-medium text-gray-700">{currency}</span>
      </p>
      <p className="text-xs text-gray-500">
        Showing only invoices with matching currency.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[920px]">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-100">
              <th className="py-2 pr-3">Supplier Name</th>
              <th className="py-2 pr-3">Invoice No</th>
              <th className="py-2 pr-3">Currency</th>
              <th className="py-2 pr-3">Balance</th>
              <th className="py-2 pr-3">Allocate Amount</th>
            </tr>
          </thead>
          <tbody>
            {eligibleInvoices.map((inv) => (
              <tr key={inv.invoiceId} className="border-b border-gray-100 hover:bg-gray-50/70">
                <td className="py-3 pr-3 text-gray-900">{inv.supplierName}</td>
                <td className="py-3 pr-3 text-gray-800">{inv.invoiceNo}</td>
                <td className="py-3 pr-3 text-gray-700">{inv.currency}</td>
                <td className="py-3 pr-3 text-gray-700">{inv.balance.toLocaleString()}</td>
                <td className="py-3 pr-3">
                  <input
                    type="number"
                    min={0}
                    max={inv.balance}
                    step="0.01"
                    value={allocations[inv.invoiceId] ?? ""}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "") {
                        setAllocations((prev) => ({ ...prev, [inv.invoiceId]: "" }));
                        return;
                      }
                      const parsed = Number(raw);
                      const safeValue = Number.isFinite(parsed)
                        ? Math.max(0, Math.min(inv.balance, parsed))
                        : 0;
                      setAllocations((prev) => ({
                        ...prev,
                        [inv.invoiceId]: safeValue.toString(),
                      }));
                    }}
                    className="w-40 rounded-lg border border-gray-300 px-3 py-2"
                  />
                </td>
              </tr>
            ))}
            {eligibleInvoices.length === 0 && (
              <tr>
                <td colSpan={5} className="py-4 text-gray-500">
                  No invoices match payment currency.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-gray-100 bg-gray-50 p-3 text-sm space-y-1">
        <p>
          Total Allocated: <span className="font-semibold">{allocatedTotal.toLocaleString()}</span>
        </p>
        <p>
          Remaining Amount:{" "}
          <span className={`font-semibold ${remaining < 0 ? "text-rose-700" : "text-gray-800"}`}>
            {remaining.toLocaleString()}
          </span>
        </p>
        {remaining !== 0 && (
          <p className="text-amber-700">
            Warning: allocation and payment total do not match exactly.
          </p>
        )}
      </div>

      {error ? <p className="text-sm text-rose-700">{error}</p> : null}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={submitRows}
          className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          Save Payment
        </button>
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50"
        >
          Back
        </button>
      </div>
    </div>
  );
}
