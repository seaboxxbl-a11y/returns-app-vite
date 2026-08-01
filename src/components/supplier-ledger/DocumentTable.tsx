import { Fragment, useState } from "react";

type InvoicePaymentHistoryItem = {
  paymentId: string;
  paymentDate: string;
  paymentCurrency: string;
  allocatedAmount: number;
  rateAtPayment: number;
  valueAtPayment: number;
  notes?: string;
};

type DocumentItem = {
  id: string;
  invoiceNumber: string;
  type: "INVOICE" | "CREDIT_NOTE";
  date: string;
  paid: number;
  currency: string;
  amount: number;
  balance: number;
  dueDate: string;
  status: "Paid" | "Partial" | "Unpaid" | "Overdue";
  rateAtInvoice?: number;
  rateAtPayment?: number;
  fxDifference?: number;
  paymentHistory?: InvoicePaymentHistoryItem[];
};

type DocumentTableProps = {
  rows: DocumentItem[];
};

const typeBadge: Record<DocumentItem["type"], string> = {
  INVOICE: "bg-blue-50 text-blue-700",
  CREDIT_NOTE: "bg-purple-50 text-purple-700",
};

const statusBadge: Record<DocumentItem["status"], string> = {
  Paid: "bg-emerald-50 text-emerald-700",
  Partial: "bg-amber-50 text-amber-700",
  Unpaid: "bg-slate-100 text-slate-700",
  Overdue: "bg-rose-50 text-rose-700",
};

export default function DocumentTable({ rows }: DocumentTableProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  return (
    <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-100">
      <h3 className="text-base font-semibold text-gray-900 mb-4">Documents</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-100">
              <th className="py-2 pr-3">Invoice No</th>
              <th className="py-2 pr-3">Type</th>
              <th className="py-2 pr-3">Date</th>
              <th className="py-2 pr-3">Due Date</th>
              <th className="py-2 pr-3">Currency</th>
              <th className="py-2 pr-3">Amount</th>
              <th className="py-2 pr-3">Paid</th>
              <th className="py-2 pr-3">Balance</th>
              <th className="py-2 pr-3">Rate @ Invoice</th>
              <th className="py-2 pr-3">Rate @ Payment</th>
              <th className="py-2 pr-3">FX Difference</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Payments</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isOpen = !!expanded[row.id];
              const paymentRows = row.paymentHistory || [];
              const totalPaid = paymentRows.reduce((sum, p) => sum + p.allocatedAmount, 0);
              const avgRate =
                paymentRows.length > 0
                  ? paymentRows.reduce((sum, p) => sum + p.rateAtPayment, 0) / paymentRows.length
                  : 0;

              return (
                <Fragment key={row.id}>
                  <tr key={row.id} className="border-b border-gray-100 hover:bg-gray-50/70">
                    <td className="py-3 pr-3 text-gray-800">{row.invoiceNumber}</td>
                    <td className="py-3 pr-3">
                      <span className={`rounded-full px-2 py-1 text-xs font-medium ${typeBadge[row.type]}`}>
                        {row.type}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-gray-700">{row.date || "-"}</td>
                    <td className="py-3 pr-3 text-gray-700">{row.dueDate || "-"}</td>
                    <td className="py-3 pr-3 text-gray-700">{row.currency}</td>
                    <td className="py-3 pr-3 text-gray-700">{row.amount.toLocaleString()}</td>
                    <td className="py-3 pr-3 text-gray-700">{row.paid.toLocaleString()}</td>
                    <td className="py-3 pr-3 text-gray-700">{row.balance.toLocaleString()}</td>
                    <td className="py-3 pr-3 text-gray-700">
                      {typeof row.rateAtInvoice === "number" ? row.rateAtInvoice.toFixed(4) : "-"}
                    </td>
                    <td className="py-3 pr-3 text-gray-700">
                      {typeof row.rateAtPayment === "number" ? row.rateAtPayment.toFixed(4) : "-"}
                    </td>
                    <td
                      className={`py-3 pr-3 ${
                        typeof row.fxDifference !== "number"
                          ? "text-gray-700"
                          : row.fxDifference > 0
                            ? "text-rose-700"
                            : row.fxDifference < 0
                              ? "text-emerald-700"
                              : "text-gray-700"
                      }`}
                    >
                      {typeof row.fxDifference === "number"
                        ? row.fxDifference.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })
                        : "-"}
                    </td>
                    <td className="py-3 pr-3">
                      <span className={`rounded-full px-2 py-1 text-xs font-medium ${statusBadge[row.status]}`}>
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpanded((prev) => ({ ...prev, [row.id]: !prev[row.id] }))
                        }
                        className="rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                      >
                        {isOpen ? "Hide Payments" : "View Payments"}
                      </button>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-gray-50/60 border-b border-gray-100">
                      <td colSpan={13} className="p-3">
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="text-left text-gray-500 border-b border-gray-100">
                                <th className="py-2 pr-3">Payment ID</th>
                                <th className="py-2 pr-3">Payment Date</th>
                                <th className="py-2 pr-3">Payment Currency</th>
                                <th className="py-2 pr-3">Allocated Amount</th>
                                <th className="py-2 pr-3">Rate @ Payment</th>
                                <th className="py-2 pr-3">Value @ Payment</th>
                                <th className="py-2 pr-3">Notes</th>
                              </tr>
                            </thead>
                            <tbody>
                              {paymentRows.length === 0 ? (
                                <tr>
                                  <td colSpan={7} className="py-2 text-gray-500">
                                    No payment allocations for this invoice.
                                  </td>
                                </tr>
                              ) : (
                                paymentRows.map((p) => (
                                  <tr key={`${row.id}-${p.paymentId}-${p.paymentDate}`} className="border-b border-gray-100">
                                    <td className="py-2 pr-3 text-gray-700">{p.paymentId}</td>
                                    <td className="py-2 pr-3 text-gray-700">{p.paymentDate}</td>
                                    <td className="py-2 pr-3 text-gray-700">{p.paymentCurrency}</td>
                                    <td className="py-2 pr-3 text-gray-700">{p.allocatedAmount.toLocaleString()}</td>
                                    <td className="py-2 pr-3 text-gray-700">{p.rateAtPayment.toFixed(4)}</td>
                                    <td className="py-2 pr-3 text-gray-700">{p.valueAtPayment.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                    <td className="py-2 pr-3 text-gray-700">{p.notes || "-"}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                        <div className="mt-2 text-xs text-gray-700 space-y-1">
                          <p>
                            Total Paid: <span className="font-medium">{totalPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                          </p>
                          <p>
                            Avg Rate @ Payment: <span className="font-medium">{paymentRows.length > 0 ? avgRate.toFixed(4) : "-"}</span>
                          </p>
                          <p>
                            FX Gain/Loss:{" "}
                            <span
                              className={`font-medium ${
                                typeof row.fxDifference !== "number"
                                  ? "text-gray-700"
                                  : row.fxDifference > 0
                                    ? "text-rose-700"
                                    : row.fxDifference < 0
                                      ? "text-emerald-700"
                                      : "text-gray-700"
                              }`}
                            >
                              {typeof row.fxDifference === "number"
                                ? row.fxDifference.toLocaleString(undefined, {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })
                                : "-"}
                            </span>
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
