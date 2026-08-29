import { useTranslation } from "../../i18n/LanguageProvider";
import { transactionStatusDisplay } from "../services/transactionStatusDisplay";
import type { SupplierTransactionRow } from "../types/transaction";

type Props = {
  row: SupplierTransactionRow;
};

export default function TransactionStatusCell({ row }: Props) {
  const { t } = useTranslation();
  const display = transactionStatusDisplay(row);

  return (
    <div className="sp-tx-status">
      <span className="sp-tx-status-kind">{t(display.kindLabelKey)}</span>
      <span className="sp-tx-status-value">{t(display.valueLabelKey)}</span>
    </div>
  );
}
