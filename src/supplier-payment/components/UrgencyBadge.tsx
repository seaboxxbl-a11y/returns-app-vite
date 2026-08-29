import { useTranslation } from "../../i18n/LanguageProvider";
import type { InvoiceUrgency } from "../types/invoice";

const LABEL_KEYS: Record<InvoiceUrgency, string> = {
  1: "supplierPayment.transactions.urgency.normal",
  2: "supplierPayment.transactions.urgency.low",
  3: "supplierPayment.transactions.urgency.medium",
  4: "supplierPayment.transactions.urgency.high",
  5: "supplierPayment.transactions.urgency.critical",
};

type Props = {
  level: InvoiceUrgency;
};

export default function UrgencyBadge({ level }: Props) {
  const { t } = useTranslation();
  const accent =
    level >= 5 ? "critical" : level >= 4 ? "high" : level >= 3 ? "medium" : "normal";

  return (
    <span className={`sp-urgency sp-urgency--${accent}`}>
      {t(LABEL_KEYS[level])}
    </span>
  );
}

export function urgencyStars(level: InvoiceUrgency): string {
  return "★".repeat(level) + "☆".repeat(Math.max(0, 5 - level));
}
