import { useTranslation } from "../../i18n/LanguageProvider";
import type { CurrencyBalanceTotals } from "../services/balanceCalculator";

type Props = {
  balances: CurrencyBalanceTotals[];
};

function formatAmount(value: number, currency: string): string {
  return `${currency} ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function SupplierBalanceSummary({ balances }: Props) {
  const { t } = useTranslation();

  if (balances.length === 0) {
    return (
      <div className="sp-empty-state sp-empty-state--compact">
        <p>{t("supplierPayment.payments.summary.empty")}</p>
      </div>
    );
  }

  return (
    <div className="sp-balance-groups">
      {balances.map((totals) => (
        <div key={totals.currency} className="sp-balance-group">
          <h3 className="sp-balance-currency">{totals.currency}</h3>
          <div className="sp-summary-grid">
            <div className="sp-summary-card sp-summary-card--default">
              <p className="sp-summary-label">
                {t("supplierPayment.transactions.summary.totalInvoices")}
              </p>
              <p className="sp-summary-value">
                {formatAmount(totals.totalInvoices, totals.currency)}
              </p>
            </div>
            <div className="sp-summary-card sp-summary-card--green">
              <p className="sp-summary-label">
                {t("supplierPayment.transactions.summary.totalCreditNotes")}
              </p>
              <p className="sp-summary-value">
                {formatAmount(totals.totalCreditNotes, totals.currency)}
              </p>
            </div>
            <div className="sp-summary-card sp-summary-card--green">
              <p className="sp-summary-label">
                {t("supplierPayment.transactions.summary.totalGifts")}
              </p>
              <p className="sp-summary-value">
                {formatAmount(totals.totalGifts, totals.currency)}
              </p>
            </div>
            <div className="sp-summary-card sp-summary-card--default">
              <p className="sp-summary-label">
                {t("supplierPayment.payments.summary.totalPaid")}
              </p>
              <p className="sp-summary-value">
                {formatAmount(totals.totalPaid, totals.currency)}
              </p>
            </div>
            <div className="sp-summary-card sp-summary-card--amber">
              <p className="sp-summary-label">
                {t("supplierPayment.payments.summary.totalOutstanding")}
              </p>
              <p className="sp-summary-value">
                {formatAmount(totals.totalOutstanding, totals.currency)}
              </p>
            </div>
            <div className="sp-summary-card sp-summary-card--default">
              <p className="sp-summary-label">
                {t("supplierPayment.payments.summary.unallocatedPayments")}
              </p>
              <p className="sp-summary-value">
                {formatAmount(totals.unallocatedPayments, totals.currency)}
              </p>
            </div>
          </div>
        </div>
      ))}
      {balances.length > 1 ? (
        <p className="sp-summary-hint">
          {t("supplierPayment.payments.summary.multiCurrencyNote")}
        </p>
      ) : null}
    </div>
  );
}
