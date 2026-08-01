/**
 * Favourite customers list (Sprint 13).
 */

import { Link } from "react-router-dom";

export default function FavouriteCustomers({
  codes,
  onToggle,
  onPick,
}: {
  codes: string[];
  onToggle?: (clientCode: string) => void;
  onPick?: () => void;
}) {
  if (codes.length === 0) {
    return (
      <p className="px-3 py-2 text-xs text-gray-400">No favourites yet.</p>
    );
  }

  return (
    <div className="mb-2">
      <p className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
        Favourites
      </p>
      <ul>
        {codes.slice(0, 12).map((code) => (
          <li
            key={code}
            className="flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-gray-50"
          >
            <Link
              to={`/credit-control/customers/${encodeURIComponent(code)}`}
              onClick={onPick}
              className="text-sm font-medium text-blue-700 hover:underline"
            >
              ★ {code}
            </Link>
            {onToggle && (
              <button
                type="button"
                className="text-xs text-gray-500 hover:text-red-600"
                onClick={() => onToggle(code)}
              >
                Unstar
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
