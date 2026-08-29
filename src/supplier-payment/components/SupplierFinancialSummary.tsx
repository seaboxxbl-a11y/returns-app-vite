import { useTranslation } from "../../i18n/LanguageProvider";
import type { SupplierCurrency } from "../types/supplier";

type Props = {
  currency: SupplierCurrency;
  totalOutstanding?: number;
  dueSoon?: number;
  overdue?: number;
  partiallyPaid?: number;
};

function formatAmount(value: number, currency: string): string {
  return `${currency} ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function SupplierFinancialSummary({
  currency,
  totalOutstanding = 0,
  dueSoon = 0,
  overdue = 0,
  partiallyPaid = 0,
}: Props) {
  const { t } = useTranslation();

  const cards = [
    {
      key: "outstanding",
      label: t("supplierPayment.suppliers.summary.totalOutstanding"),
      value: formatAmount(totalOutstanding, currency),
      accent: "default" as const,
    },
    {
      key: "dueSoon",
      label: t("supplierPayment.suppliers.summary.dueSoon"),
      value: formatAmount(dueSoon, currency),
      accent: "amber" as const,
    },
    {
      key: "overdue",
      label: t("supplierPayment.suppliers.summary.overdue"),
      value: formatAmount(overdue, currency),
      accent: "red" as const,
    },
    {
      key: "partiallyPaid",
      label: t("supplierPayment.suppliers.summary.partiallyPaid"),
      value: formatAmount(partiallyPaid, currency),
      accent: "green" as const,
    },
  ];

  return (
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
  );
}
