import { useMemo } from "react";

type SupplierItem = {
  id: string;
  name: string;
};

type AllocationItem = {
  supplierId: string;
  allocatedAmount: number;
};

type PaymentItem = {
  id: string;
  reference: string;
  date: string;
  currency: string;
  totalAmount: number;
  remainingAmount: number;
  status: "ACTIVE" | "REVERSED";
  allocations: AllocationItem[];
};

type PaymentsLedgerTableProps = {
  payments: PaymentItem[];
  suppliers: SupplierItem[];
};

export default function PaymentsLedgerTable({
  payments,
  suppliers,
}: PaymentsLedgerTableProps) {
  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s.name])),
    [suppliers]
  );

  const sortedRows = useMemo(
    () =>
      [...payments].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [payments]
  );

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm border border-gray-100">
      <h3 className="text-base font-semibold text-gray-900 mb-3">
        Global Payments Ledger
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[980px]">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-100">
              <th className="py-2 pr-3">Payment ID</th>
              <th className="py-2 pr-3">Reference</th>
              <th className="py-2 pr-3">Date</th>
              <th className="py-2 pr-3">Supplier(s)</th>
              <th className="py-2 pr-3">Currency</th>
              <th className="py-2 pr-3">Total Amount</th>
              <th className="py-2 pr-3">Allocated Amount</th>
              <th className="py-2 pr-3">Remaining Amount</th>
              <th className="py-2 pr-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {sortedRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-4 text-gray-500">
                  No payments recorded yet.
                </td>
              </tr>
            ) : (
              sortedRows.map((payment) => {
                const allocatedTotal = payment.allocations.reduce(
                  (sum, allocation) => sum + allocation.allocatedAmount,
                  0
                );
                const supplierNames = Array.from(
                  new Set(
                    payment.allocations.map(
                      (allocation) =>
                        supplierMap.get(allocation.supplierId) ||
                        allocation.supplierId
                    )
                  )
                );

                return (
                  <tr
                    key={payment.id}
                    className={`border-b border-gray-100 hover:bg-gray-50/70 ${
                      payment.status === "REVERSED" ? "opacity-60 bg-gray-50" : ""
                    }`}
                  >
                    <td className="py-2 pr-3 text-gray-800">{payment.id}</td>
                    <td className="py-2 pr-3 text-gray-800">{payment.reference}</td>
                    <td className="py-2 pr-3 text-gray-700">{payment.date}</td>
                    <td className="py-2 pr-3 text-gray-700">
                      {supplierNames.length > 0 ? supplierNames.join(", ") : "-"}
                    </td>
                    <td className="py-2 pr-3 text-gray-700">{payment.currency}</td>
                    <td className="py-2 pr-3 text-gray-700">
                      {payment.totalAmount.toLocaleString()}
                    </td>
                    <td className="py-2 pr-3 text-gray-700">
                      {allocatedTotal.toLocaleString()}
                    </td>
                    <td className="py-2 pr-3 text-gray-700">
                      {payment.remainingAmount.toLocaleString()}
                    </td>
                    <td className="py-2 pr-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${
                          payment.status === "REVERSED"
                            ? "bg-gray-200 text-gray-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {payment.status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
