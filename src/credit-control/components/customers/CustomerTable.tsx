import { memo } from "react";
import { Link } from "react-router-dom";
import type { ReferenceCustomer } from "../../types";
import type { CustomerStatusResult } from "../../services/customerStatusService";
import { statusIndexKey } from "../../services/customerStatusService";
import { formatCustomerLastUpdated } from "../../utils/formatCustomerDisplay";
import { CcEmptyState } from "../ui/CcUi";
import CollectionStatusBadge from "./CollectionStatusBadge";

type CustomerTableProps = {
  customers: ReferenceCustomer[];
  statusByKey?: Map<string, CustomerStatusResult>;
  isFavourite?: (clientCode: string) => boolean;
  onToggleFavourite?: (clientCode: string) => void;
  onClearFilters?: () => void;
};

/**
 * Read-only customers table. Sprint 14: sticky header/col, empty state, a11y.
 */
function CustomerTable({
  customers,
  statusByKey,
  isFavourite,
  onToggleFavourite,
  onClearFilters,
}: CustomerTableProps) {
  if (customers.length === 0) {
    return (
      <CcEmptyState
        icon="👥"
        title="No customers found"
        description="Try adjusting filters, quick chips, or search for a different client."
        actionLabel={onClearFilters ? "Clear filters" : undefined}
        onAction={onClearFilters}
      />
    );
  }

  return (
    <div className="cc-table-wrap">
      <table className="cc-table">
        <thead>
          <tr>
            <th className="cc-sticky-col w-10" scope="col">
              <span className="sr-only">Favourite</span>
            </th>
            <th scope="col">Client Code</th>
            <th scope="col">Customer Name</th>
            <th scope="col">Status</th>
            <th scope="col">Category</th>
            <th scope="col">Salesperson</th>
            <th scope="col">Last Updated</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((c) => {
            const st = statusByKey?.get(
              statusIndexKey(c.clientCode, c.customerName)
            );
            const fav = isFavourite?.(c.clientCode) ?? false;
            return (
              <tr key={c.id}>
                <td className="cc-sticky-col">
                  {onToggleFavourite && (
                    <button
                      type="button"
                      aria-label={
                        fav
                          ? `Remove ${c.customerName || c.clientCode} from favourites`
                          : `Add ${c.customerName || c.clientCode} to favourites`
                      }
                      title={fav ? "Remove favourite" : "Add favourite"}
                      className={`text-lg leading-none ${fav ? "text-amber-500" : "text-gray-300 hover:text-amber-400"}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onToggleFavourite(c.clientCode);
                      }}
                    >
                      ★
                    </button>
                  )}
                </td>
                <td>
                  <Link
                    to={`/credit-control/customers/${encodeURIComponent(c.id)}`}
                    className="font-medium text-blue-700 hover:underline"
                  >
                    {c.clientCode || c.id}
                  </Link>
                </td>
                <td className="text-gray-900">
                  <Link
                    to={`/credit-control/customers/${encodeURIComponent(c.id)}`}
                    className="hover:underline"
                  >
                    {c.customerName || "—"}
                  </Link>
                </td>
                <td>
                  {st ? (
                    <CollectionStatusBadge status={st.status} />
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </td>
                <td className="text-gray-700">{c.category || "—"}</td>
                <td className="text-gray-700">{c.salesperson || "—"}</td>
                <td className="whitespace-nowrap text-gray-700">
                  {formatCustomerLastUpdated(c.lastUpdated)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default memo(CustomerTable);
