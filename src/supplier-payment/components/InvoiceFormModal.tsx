import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";
import { calculateDueDateFromCreditTerms, formatDisplayDate } from "../services/dueDateCalculator";
import type { InvoiceUrgency, SupplierInvoiceFormValues } from "../types/invoice";
import { INVOICE_URGENCY_LEVELS } from "../types/invoice";
import type { SupplierCurrency } from "../types/supplier";
import DocumentCapturePanel from "./DocumentCapturePanel";

type Props = {
  open: boolean;
  mode: "create" | "edit";
  initialValues: SupplierInvoiceFormValues;
  busy?: boolean;
  error?: string | null;
  pdfFile?: File | null;
  onPdfChange?: (file: File | null) => void;
  onClose: () => void;
  onSubmit: (values: SupplierInvoiceFormValues) => void;
};

export default function InvoiceFormModal({
  open,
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

  const calculatedDueDate = useMemo(() => {
    const creditDays =
      values.creditDays.trim() === "" ? null : Number(values.creditDays);
    return calculateDueDateFromCreditTerms(
      values.calculationStartDate || null,
      Number.isFinite(creditDays) ? creditDays : null
    );
  }, [values.calculationStartDate, values.creditDays]);

  if (!open) return null;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit({
      ...values,
      calculatedDueDate: calculatedDueDate ?? values.calculatedDueDate,
    });
  };

  const applyCalculatedDueDate = () => {
    if (!calculatedDueDate) return;
    setValues((prev) => ({
      ...prev,
      calculatedDueDate,
      dueDate: calculatedDueDate,
    }));
  };

  return (
    <div
      className="sp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sp-invoice-form-title"
      onClick={onClose}
    >
      <div className="sp-modal sp-modal--wide" onClick={(e) => e.stopPropagation()}>
        <div className="sp-modal-header">
          <h2 id="sp-invoice-form-title" className="sp-modal-title">
            {mode === "create"
              ? t("supplierPayment.transactions.invoice.add")
              : t("supplierPayment.transactions.invoice.edit")}
          </h2>
        </div>

        <form className="sp-modal-form" onSubmit={handleSubmit}>
          <div className="sp-form-grid">
            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.invoiceNumber")} *
              </span>
              <input
                className="sp-field-input"
                required
                value={values.invoiceNumber}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, invoiceNumber: e.target.value }))
                }
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.purchaseOrderNumber")}
              </span>
              <input
                className="sp-field-input"
                value={values.purchaseOrderNumber}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, purchaseOrderNumber: e.target.value }))
                }
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.invoiceDate")} *
              </span>
              <input
                type="date"
                className="sp-field-input"
                required
                value={values.invoiceDate}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, invoiceDate: e.target.value }))
                }
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.amount")} *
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
                {t("supplierPayment.transactions.invoice.fields.currency")} *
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

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.urgency")}
              </span>
              <select
                className="sp-field-input"
                value={values.urgency}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    urgency: Number(e.target.value) as InvoiceUrgency,
                  }))
                }
              >
                {INVOICE_URGENCY_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {t(
                      `supplierPayment.transactions.urgency.${
                        ["normal", "low", "medium", "high", "critical"][level - 1]
                      }`
                    )}
                  </option>
                ))}
              </select>
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.creditDays")}
              </span>
              <input
                type="number"
                min={0}
                step={1}
                className="sp-field-input"
                value={values.creditDays}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, creditDays: e.target.value }))
                }
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.calculationStartDate")}
              </span>
              <input
                type="date"
                className="sp-field-input"
                value={values.calculationStartDate}
                onChange={(e) =>
                  setValues((prev) => ({
                    ...prev,
                    calculationStartDate: e.target.value,
                  }))
                }
              />
            </label>

            <div className="sp-field sp-due-preview">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.calculatedDueDate")}
              </span>
              <p className="sp-due-preview-value">
                {calculatedDueDate
                  ? formatDisplayDate(calculatedDueDate)
                  : t("supplierPayment.transactions.invoice.calculatedDueDateEmpty")}
              </p>
              <button
                type="button"
                className="sbx-btn sbx-btn--secondary sp-btn-compact"
                disabled={!calculatedDueDate}
                onClick={applyCalculatedDueDate}
              >
                {t("supplierPayment.transactions.invoice.applyCalculatedDueDate")}
              </button>
            </div>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.finalDueDate")}
              </span>
              <input
                type="date"
                className="sp-field-input"
                value={values.dueDate}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, dueDate: e.target.value }))
                }
              />
            </label>

            <label className="sp-field sp-field--full">
              <span className="sp-field-label">
                {t("supplierPayment.transactions.invoice.fields.notes")}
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
                  context="invoice"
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
              <span>{t("supplierPayment.transactions.invoice.fields.isActive")}</span>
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
