import type { ReactNode } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";

type Props = {
  children?: ReactNode;
};

export default function SupplierPaymentPlaceholder({ children }: Props) {
  const { t } = useTranslation();

  return (
    <section className="sp-placeholder sbx-card" aria-label={t("common.comingSoon")}>
      <p className="sp-placeholder-lead">{t("supplierPayment.comingSoon")}</p>
      {children ? <div className="sp-placeholder-body">{children}</div> : null}
    </section>
  );
}
