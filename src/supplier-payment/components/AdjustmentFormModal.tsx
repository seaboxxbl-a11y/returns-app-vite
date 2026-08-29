import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";
import type { SupplierAdjustmentFormValues, SupplierAdjustmentType } from "../types/adjustment";
import type { SupplierCurrency } from "../types/supplier";
import DocumentCapturePanel from "./DocumentCapturePanel";

type Props = {
  open: boolean;
  type: SupplierAdjustmentType;
  mode: "create" | "edit";
  initialValues: SupplierAdjustmentFormValues;
  busy?: boolean;
  error?: string | null;
  pdfFile?: File | null;
  onPdfChange?: (file: File | null) => void;
  onClose: () => void;
  onSubmit: (values: SupplierAdjustmentFormValues) => void;
};

export default function AdjustmentFormModal({
  open,
  type,
  mode,
  initialValues,
  busy = false,
  error,
  pdfFile,
  onPdfChange,
  onClose,
  onSubmit,
}: Props) {
  const { t } = useTranslation();
  const [values, setValues] = useState(initialValues);

  useEffect(() => {
    if (open) setValues(initialValues);
  }, [open, initialValues]);

  if (!open) return null;

  const titleKey =
    type === "gift"
      ? mode === "create"
        ? "supplierPayment.transactions.gift.add"
        : "supplierPayment.transactions.gift.edit"
      : mode === "create"
        ? "supplierPayment.transactions.creditNote.add"
        : "supplierPayment.transactions.creditNote.edit";

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(values);
  };

  return (
    <div
      className="sp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sp-adjustment-form-title"
      onClick={onClose}
    >
      <div className="sp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sp-modal-header">
          <h2 id="sp-adjustment-form-title" className="sp-modal-title">
            {t(titleKey)}
          </h2>
        </div>

        <form className="sp-modal-form" onSubmit={handleSubmit}>
          <div className="sp-form-grid">
            <label className="sp-field sp-field--full">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.adjustment.fields.referenceNumber")}
                {type === "credit_note" ? " *" : ""}
              </span>
              <input
                className="sp-field-input"
                required={type === "credit_note"}
                value={values.referenceNumber}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, referenceNumber: e.target.value }))
                }
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.adjustment.fields.date")} *
              </span>
              <input
                type="date"
                className="sp-field-input"
                required
                value={values.date}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, date: e.target.value }))
                }
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.adjustment.fields.amount")} *
              </span>
              <input
                type="number"
                min={0.01}
                step={0.01}
                className="sp-field-input"
                required
                value={values.amount}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, amount: e.target.value }))
                }
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.adjustment.fields.currency")} *
              </span>
              <select
                className="sp-field-input"
                required
                value={values.currency}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    currency: e.target.value as SupplierCurrency,
                  }))
                }
              >
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
                <option value="MUR">MUR</option>
              </select>
            </label>

            <label className="sp-field sp-field--full">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.adjustment.fields.notes")}
              </span>
              <textarea
                rows={3}
                className="sp-field-input sp-field-textarea"
                value={values.notes}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, notes: e.target.value }))
                }
              />
            </label>

            {onPdfChange ? (
              <div className="sp-field sp-field--full">
                <DocumentCapturePanel
                  context={type === "gift" ? "gift" : "credit_note"}
                  value={pdfFile ?? null}
                  onChange={onPdfChange}
                  disabled={busy}
                  optional
                />
              </div>
            ) : null}

            <label className="sp-field sp-field--checkbox sp-field--full">
              <input
                type="checkbox"
                checked={values.isActive}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, isActive: e.target.checked }))
                }
              />
              <span>{t("supplierPayment.transactions.adjustment.fields.isActive")}</span>
            </label>
          </div>

          {error ? (
            <p className="sp-form-error" role="alert">
              {error}
            </p>
          ) : null}

          <div className="sp-modal-actions">
            <button
              type="button"
              className="sbx-btn sbx-btn--secondary"
              onClick={onClose}
              disabled={busy}
            >
              {t("common.cancel")}
            </button>
            <button type="submit" className="sbx-btn sbx-btn--primary" disabled={busy}>
              {busy ? t("common.loading") : t("common.save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
