import type { CustomerDeliveryRow } from "../models/Customer360Types";
import { formatDate } from "../utils/format";

type Props = { deliveries: CustomerDeliveryRow[] };

export default function DeliveryHistoryTable({ deliveries }: Props) {
  return (
    <div className="c360-card overflow-x-auto">
      <h3 className="mb-3 text-sm font-semibold text-slate-100">Delivery history</h3>
      <table className="c360-table">
        <thead>
          <tr>
            <th>Delivery</th>
            <th>Invoice</th>
            <th>Driver</th>
            <th>Date</th>
            <th>Status</th>
            <th>POD</th>
            <th>Photos</th>
          </tr>
        </thead>
        <tbody>
          {deliveries.map((d) => (
            <tr key={d.deliveryNumber}>
              <td>{d.deliveryNumber}</td>
              <td>{d.invoiceNumber}</td>
              <td>{d.driver}</td>
              <td>{formatDate(d.date)}</td>
              <td>{d.status}</td>
              <td>{d.signedPod ? "Signed" : "—"}</td>
              <td>{d.photoCount}</td>
            </tr>
          ))}
          {!deliveries.length ? (
            <tr>
              <td colSpan={7} className="text-slate-500">
                No deliveries.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}
