import { useTranslation } from "../../i18n/LanguageProvider";
import type { SupplierBalanceTotals } from "../services/balanceCalculator";

type Props = {
  totals: SupplierBalanceTotals;
  foreignCurrencyNote?: boolean;
};

function formatAmount(value: number, currency: string): string {
  return `${currency} ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function SupplierTransactionSummary({
  totals,
  foreignCurrencyNote = false,
}: Props) {
  const { t } = useTranslation();

  const cards = [
    {
      key: "invoices",
      label: t("supplierPayment.transactions.summary.totalInvoices"),
      value: formatAmount(totals.totalInvoices, totals.currency),
      accent: "default" as const,
    },
    {
      key: "creditNotes",
      label: t("supplierPayment.transactions.summary.totalCreditNotes"),
      value: formatAmount(totals.totalCreditNotes, totals.currency),
      accent: "green" as const,
    },
    {
      key: "gifts",
      label: t("supplierPayment.transactions.summary.totalGifts"),
      value: formatAmount(totals.totalGifts, totals.currency),
      accent: "green" as const,
    },
    {
      key: "outstanding",
      label: t("supplierPayment.transactions.summary.outstandingBeforePayments"),
      value: formatAmount(totals.outstandingBeforePayments, totals.currency),
      accent: "amber" as const,
    },
  ];

  return (
    <div>
      <div className="sp-summary-grid">
        {cards.map((card) => (
          <div
            key={card.key}
            className={`sp-summary-card sp-summary-card--${card.accent}`}
          >
            <p className="sp-summary-label">{card.label}</p>
            <p className="sp-summary-value">{card.value}</p>
          </div>
        ))}
      </div>
      {foreignCurrencyNote ? (
        <p className="sp-summary-hint">{t("supplierPayment.transactions.summary.foreignCurrencyNote")}</p>
      ) : null}
    </div>
  );
}
