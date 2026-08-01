import type { CustomerPaymentRow } from "../models/Customer360Types";
import { formatDate, formatMoney } from "../utils/format";

type Props = { payments: CustomerPaymentRow[] };

export default function PaymentHistoryTable({ payments }: Props) {
  return (
    <div className="c360-card overflow-x-auto">
      <h3 className="mb-3 text-sm font-semibold text-slate-100">Payment history</h3>
      <table className="c360-table">
        <thead>
          <tr>
            <th>Payment</th>
            <th>Receipt</th>
            <th>Method</th>
            <th>Amount</th>
            <th>Collector</th>
            <th>Date</th>
            <th>PDF</th>
          </tr>
        </thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p.paymentId}>
              <td>{p.paymentId}</td>
              <td>{p.receiptNumber}</td>
              <td>{p.method}</td>
              <td className="tabular-nums">{formatMoney(p.amount)}</td>
              <td>{p.collector}</td>
              <td>{formatDate(p.paymentDate)}</td>
              <td>{p.receiptPdfAvailable ? "Available" : "—"}</td>
            </tr>
          ))}
          {!payments.length ? (
            <tr>
              <td colSpan={7} className="text-slate-500">
                No payments.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
