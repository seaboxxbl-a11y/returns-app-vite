import { useTranslation } from "../../i18n/LanguageProvider";
import { INVOICE_URGENCY_LEVELS, type InvoiceUrgency } from "../types/invoice";
import { normalizeInvoiceUrgency, urgencyLabelKey } from "../services/urgencyUtils";
import UrgencyBadge from "./UrgencyBadge";

type Props = {
  value: InvoiceUrgency | number;
  onChange?: (level: InvoiceUrgency) => void;
  disabled?: boolean;
  readOnly?: boolean;
  ariaLabel?: string;
};

export default function UrgencyEditor({
  value,
  onChange,
  disabled = false,
  readOnly = false,
  ariaLabel,
}: Props) {
  const { t } = useTranslation();
  const level = normalizeInvoiceUrgency(value);

  if (readOnly || !onChange) {
    return <UrgencyBadge level={level} />;
  }

  return (
    <select
      className="sp-field-input sp-urgency-select"
      value={level}
      disabled={disabled}
      aria-label={ariaLabel ?? t("supplierPayment.transactions.invoice.fields.urgency")}
      onChange={(e) => onChange(Number(e.target.value) as InvoiceUrgency)}
    >
      {INVOICE_URGENCY_LEVELS.map((option) => (
        <option key={option} value={option}>
          {t(urgencyLabelKey(option))}
        </option>
      ))}
    </select>
  );
}
