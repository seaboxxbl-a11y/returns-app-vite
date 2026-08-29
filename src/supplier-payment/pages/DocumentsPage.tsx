import { useState } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";
import RemittanceAdvicePanel from "../components/RemittanceAdvicePanel";
import StatementOfAccountPanel from "../components/StatementOfAccountPanel";
import SupplierPaymentDocumentTabs from "../components/SupplierPaymentDocumentTabs";
import SupplierPaymentWorkspaceLayout from "../components/SupplierPaymentWorkspaceLayout";
import type { SupplierPaymentDocumentTab } from "../types";

export default function DocumentsPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SupplierPaymentDocumentTab>("remittance");

  return (
    <SupplierPaymentWorkspaceLayout
      title={t("supplierPayment.pages.documents.title")}
      subtitle={t("supplierPayment.pages.documents.subtitle")}
    >
      <SupplierPaymentDocumentTabs active={activeTab} onChange={setActiveTab} />
      {activeTab === "remittance" ? (
        <RemittanceAdvicePanel />
      ) : (
        <StatementOfAccountPanel />
      )}
    </SupplierPaymentWorkspaceLayout>
  );
}
