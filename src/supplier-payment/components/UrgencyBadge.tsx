import { useTranslation } from "../../i18n/LanguageProvider";
import type { InvoiceUrgency } from "../types/invoice";
import { normalizeInvoiceUrgency, urgencyAccentClass, urgencyLabelKey } from "../services/urgencyUtils";

type Props = {
  level: InvoiceUrgency | number;
};

export default function UrgencyBadge({ level }: Props) {
  const { t } = useTranslation();
  const normalized = normalizeInvoiceUrgency(level);

  return (
    <span className={`sp-urgency sp-urgency--${urgencyAccentClass(normalized)}`}>
      {t(urgencyLabelKey(normalized))}
    </span>
  );
}

export function urgencyStars(level: InvoiceUrgency | number): string {
  const normalized = normalizeInvoiceUrgency(level);
  return "★".repeat(normalized) + "☆".repeat(Math.max(0, 4 - normalized));
}
