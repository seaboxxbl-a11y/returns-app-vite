import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import { formatDisplayDate } from "../services/dueDateCalculator";
import { computeDueDateHint } from "../services/dueDateHint";
import { normalizeInvoiceUrgency } from "../services/urgencyUtils";
import type { SupplierTransactionRow } from "../types/transaction";
import TransactionStatusCell from "./TransactionStatusCell";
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

function DueDateCell({ row }: { row: SupplierTransactionRow }) {
  const { t } = useTranslation();
  const hint = row.kind === "invoice" ? computeDueDateHint(row.dueDate) : null;

  return (
    <td>
      {formatDisplayDate(row.dueDate)}
      {hint ? (
        <span className="sp-due-hint">
          {hint.kind === "dueToday"
            ? t("supplierPayment.transactions.dueHint.dueToday")
            : hint.kind === "dueInDays"
              ? t("supplierPayment.transactions.dueHint.dueInDays", {
                  days: hint.days,
                })
              : t("supplierPayment.transactions.dueHint.overdueDays", {
                  days: hint.days,
                })}
        </span>
      ) : null}
    </td>
  );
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
            <th>{t("supplierPayment.transactions.columns.statusDetail")}</th>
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
              <DueDateCell row={row} />
              <td>
                {row.urgency != null ? (
                  <UrgencyBadge level={normalizeInvoiceUrgency(row.urgency) as InvoiceUrgency} />
                ) : (
                  "—"
                )}
              </td>
              <td className="tabular-nums">{formatSignedAmount(row)}</td>
              <td>
                <TransactionStatusCell row={row} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
