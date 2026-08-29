import { useTranslation } from "../../i18n/LanguageProvider";
import SupplierPaymentPlaceholder from "../components/SupplierPaymentPlaceholder";
import SupplierPaymentWorkspaceLayout from "../components/SupplierPaymentWorkspaceLayout";

export default function OverviewPage() {
  const { t } = useTranslation();

  return (
    <SupplierPaymentWorkspaceLayout
      title={t("supplierPayment.pages.overview.title")}
      subtitle={t("supplierPayment.pages.overview.subtitle")}
    >
      <SupplierPaymentPlaceholder>
        <p className="sp-hierarchy-note">{t("supplierPayment.hierarchyNote")}</p>
      </SupplierPaymentPlaceholder>
    </SupplierPaymentWorkspaceLayout>
  );
}
