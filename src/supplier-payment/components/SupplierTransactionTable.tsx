import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import { formatDisplayDate } from "../services/dueDateCalculator";
import { invoicePaymentStatusLabelKey } from "../services/invoicePaymentStatus";
import type { SupplierTransactionRow } from "../types/transaction";
import UrgencyBadge from "./UrgencyBadge";
import type { InvoiceUrgency } from "../types/invoice";

type Props = {
  rows: SupplierTransactionRow[];
  emptyMessage: string;
};

function formatSignedAmount(row: SupplierTransactionRow): string {
  const sign = row.balanceImpact < 0 ? "−" : "+";
  return `${sign} ${row.currency} ${Math.abs(row.amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function SupplierTransactionTable({ rows, emptyMessage }: Props) {
  const { t } = useTranslation();

  if (rows.length === 0) {
    return (
      <div className="sp-empty-state sp-empty-state--compact">
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="sp-table-wrap">
      <table className="sp-table">
        <thead>
          <tr>
            <th>{t("supplierPayment.transactions.columns.date")}</th>
            <th>{t("supplierPayment.transactions.columns.type")}</th>
            <th>{t("supplierPayment.transactions.columns.reference")}</th>
            <th>{t("supplierPayment.transactions.columns.amount")}</th>
            <th>{t("supplierPayment.transactions.columns.dueDate")}</th>
            <th>{t("supplierPayment.transactions.columns.urgency")}</th>
            <th>{t("supplierPayment.transactions.columns.balanceImpact")}</th>
            <th>{t("supplierPayment.transactions.columns.status")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.kind}-${row.id}`} className={row.isActive ? "" : "sp-row-inactive"}>
              <td>{formatDisplayDate(row.date)}</td>
              <td>{t(`supplierPayment.transactions.types.${row.kind}`)}</td>
              <td>
                {row.kind === "invoice" || row.kind === "payment" ? (
                  <Link to={row.detailHref} className="sp-table-link-inline">
                    {row.reference}
                  </Link>
                ) : (
                  row.reference
                )}
              </td>
              <td className="tabular-nums">
                {row.currency}{" "}
                {row.amount.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </td>
              <td>{formatDisplayDate(row.dueDate)}</td>
              <td>
                {row.urgency != null ? (
                  <UrgencyBadge level={row.urgency as InvoiceUrgency} />
                ) : (
                  "—"
                )}
              </td>
              <td className="tabular-nums">{formatSignedAmount(row)}</td>
              <td>
                {row.kind === "invoice" && row.paymentStatus
                  ? t(invoicePaymentStatusLabelKey(row.paymentStatus))
                  : row.kind === "payment"
                    ? row.isActive
                      ? t("supplierPayment.payments.status.active")
                      : t("supplierPayment.payments.status.void")
                    : row.isActive
                      ? t("supplierPayment.transactions.status.active")
                      : t("supplierPayment.transactions.status.inactive")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
