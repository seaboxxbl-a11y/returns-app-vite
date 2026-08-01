import type { CustomerInvoiceRow } from "../models/Customer360Types";
import { useInvoiceHistoryFilter } from "../hooks/useCustomer360";
import { formatDate, formatMoney } from "../utils/format";

type Props = { invoices: CustomerInvoiceRow[] };

export default function InvoiceHistoryTable({ invoices }: Props) {
  const f = useInvoiceHistoryFilter(invoices);
  const statuses = Array.from(new Set(invoices.map((i) => i.status)));

  return (
    <div className="c360-card space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-100">Invoice history</h3>
        <div className="flex flex-wrap gap-2">
          <input
            className="c360-input max-w-[160px]"
            placeholder="Search…"
            value={f.search}
            onChange={(e) => f.setSearch(e.target.value)}
          />
          <select
            className="c360-input max-w-[140px]"
            value={f.status}
            onChange={(e) => f.setStatus(e.target.value)}
          >
            <option value="all">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            className="c360-input max-w-[150px]"
            value={f.sort}
            onChange={(e) =>
              f.setSort(e.target.value as "dateDesc" | "dateAsc" | "amountDesc")
            }
          >
            <option value="dateDesc">Date ↓</option>
            <option value="dateAsc">Date ↑</option>
            <option value="amountDesc">Amount ↓</option>
          </select>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="c360-table">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Date</th>
              <th>Due</th>
              <th>Amount</th>
              <th>Balance</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {f.filtered.map((row) => (
              <tr key={row.invoiceNumber}>
                <td>{row.invoiceNumber}</td>
                <td>{formatDate(row.invoiceDate)}</td>
                <td>{formatDate(row.dueDate)}</td>
                <td className="tabular-nums">{formatMoney(row.amount)}</td>
                <td className="tabular-nums">{formatMoney(row.balance)}</td>
                <td>{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
