/**
 * Recent customers list (localStorage) — Sprint 13.
 */

import { Link } from "react-router-dom";
import type { RecentCustomer } from "../../hooks/useRecentCustomers";

export default function RecentCustomers({
  recent,
  onPick,
}: {
  recent: RecentCustomer[];
  onPick?: () => void;
}) {
  if (recent.length === 0) {
    return (
      <p className="px-3 py-2 text-xs text-gray-400">No recent customers yet.</p>
    );
  }

  return (
    <div className="mb-2">
      <p className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
        Recent
      </p>
      <ul>
        {recent.slice(0, 8).map((r) => (
          <li key={r.customerDocId || r.clientCode}>
            <Link
              to={`/credit-control/customers/${encodeURIComponent(r.customerDocId || r.clientCode)}`}
              onClick={onPick}
              className="block px-3 py-2 text-sm hover:bg-gray-50"
            >
              <span className="font-medium text-gray-900">
                {r.customerName || r.clientCode}
              </span>
              <span className="ml-2 text-xs text-gray-500">{r.clientCode}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
