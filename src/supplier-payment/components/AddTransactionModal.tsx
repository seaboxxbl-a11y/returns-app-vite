import { useTranslation } from "../../i18n/LanguageProvider";
import type { SupplierAdjustmentType } from "../types/adjustment";

export type AddTransactionChoice = "invoice" | SupplierAdjustmentType;

type Props = {
  open: boolean;
  onClose: () => void;
  onChoose: (choice: AddTransactionChoice) => void;
};

export default function AddTransactionModal({ open, onClose, onChoose }: Props) {
  const { t } = useTranslation();

  if (!open) return null;

  const options: { id: AddTransactionChoice; labelKey: string; hintKey: string }[] = [
    {
      id: "invoice",
      labelKey: "supplierPayment.transactions.add.invoice",
      hintKey: "supplierPayment.transactions.add.invoiceHint",
    },
    {
      id: "credit_note",
      labelKey: "supplierPayment.transactions.add.creditNote",
      hintKey: "supplierPayment.transactions.add.creditNoteHint",
    },
    {
      id: "gift",
      labelKey: "supplierPayment.transactions.add.gift",
      hintKey: "supplierPayment.transactions.add.giftHint",
    },
  ];

  return (
    <div
      className="sp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sp-add-transaction-title"
      onClick={onClose}
    >
      <div className="sp-modal sp-modal--narrow" onClick={(e) => e.stopPropagation()}>
        <div className="sp-modal-header">
          <h2 id="sp-add-transaction-title" className="sp-modal-title">
            {t("supplierPayment.transactions.add.title")}
          </h2>
          <p className="sp-modal-subtitle">{t("supplierPayment.transactions.add.subtitle")}</p>
        </div>
        <div className="sp-add-transaction-options">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              className="sp-add-transaction-option"
              onClick={() => {
                onChoose(option.id);
                onClose();
              }}
            >
              <span className="sp-add-transaction-option-title">{t(option.labelKey)}</span>
              <span className="sp-add-transaction-option-hint">{t(option.hintKey)}</span>
            </button>
          ))}
        </div>
        <div className="sp-modal-actions">
          <button type="button" className="sbx-btn sbx-btn--secondary" onClick={onClose}>
            {t("common.cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
