import { useTranslation } from "../../i18n/LanguageProvider";
import type { SupplierPaymentDocumentTab } from "../types";

type Props = {
  active: SupplierPaymentDocumentTab;
  onChange: (tab: SupplierPaymentDocumentTab) => void;
};

const TABS: { id: SupplierPaymentDocumentTab; labelKey: string }[] = [
  {
    id: "remittance",
    labelKey: "supplierPayment.documents.remittanceAdvice",
  },
  {
    id: "statement",
    labelKey: "supplierPayment.documents.statementOfAccount",
  },
];

export default function SupplierPaymentDocumentTabs({ active, onChange }: Props) {
  const { t } = useTranslation();

  return (
    <div className="sp-doc-tabs" role="tablist" aria-label={t("supplierPayment.nav.documents")}>
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          className={`sp-doc-tab${active === tab.id ? " sp-doc-tab--active" : ""}`}
          onClick={() => onChange(tab.id)}
        >
          {t(tab.labelKey)}
        </button>
      ))}
    </div>
  );
}
