import type { CustomerReturnRow } from "../models/Customer360Types";
import { formatDate } from "../utils/format";

type Props = { returns: CustomerReturnRow[] };

export default function ReturnsTable({ returns }: Props) {
  return (
    <div className="c360-card overflow-x-auto">
      <h3 className="mb-3 text-sm font-semibold text-slate-100">Returns</h3>
      <table className="c360-table">
        <thead>
          <tr>
            <th>Reference</th>
            <th>Reason</th>
            <th>Status</th>
            <th>Date</th>
            <th>Resolution</th>
          </tr>
        </thead>
        <tbody>
          {returns.map((r) => (
            <tr key={r.reference}>
              <td>{r.reference}</td>
              <td>{r.reason}</td>
              <td>{r.status}</td>
              <td>{formatDate(r.date)}</td>
              <td>{r.resolution}</td>
            </tr>
          ))}
          {!returns.length ? (
            <tr>
              <td colSpan={5} className="text-slate-500">
                No returns.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
