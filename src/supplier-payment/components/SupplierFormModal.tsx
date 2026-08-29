import type { FormEvent } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";
import type { SupplierCurrency } from "../types/supplier";

const EMPTY_FORM = {
  name: "",
  code: "",
  country: "",
  defaultCurrency: "MUR" as SupplierCurrency,
  defaultCreditDays: "",
  contactName: "",
  email: "",
  phone: "",
  notes: "",
  isActive: true,
};

type Props = {
  open: boolean;
  mode: "create" | "edit";
  initialValues?: typeof EMPTY_FORM & { isActive: boolean; defaultCurrency: SupplierCurrency };
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (values: typeof EMPTY_FORM & { isActive: boolean; defaultCurrency: SupplierCurrency }) => void;
};

export default function SupplierFormModal({
  open,
  mode,
  initialValues,
  busy = false,
  error,
  onClose,
  onSubmit,
}: Props) {
  const { t } = useTranslation();

  if (!open) return null;

  const values = initialValues ?? EMPTY_FORM;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const isActiveEl = form.elements.namedItem("isActive");
    const isActive =
      isActiveEl instanceof HTMLInputElement ? isActiveEl.checked : true;
    onSubmit({
      name: String(data.get("name") ?? "").trim(),
      code: String(data.get("code") ?? "").trim(),
      country: String(data.get("country") ?? "").trim(),
      defaultCurrency: String(data.get("defaultCurrency") ?? "MUR") as SupplierCurrency,
      defaultCreditDays: String(data.get("defaultCreditDays") ?? "").trim(),
      contactName: String(data.get("contactName") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      notes: String(data.get("notes") ?? "").trim(),
      isActive,
    });
  };

  return (
    <div
      className="sp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sp-supplier-form-title"
      onClick={onClose}
    >
      <div className="sp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sp-modal-header">
          <h2 id="sp-supplier-form-title" className="sp-modal-title">
            {mode === "create"
              ? t("supplierPayment.suppliers.addSupplier")
              : t("supplierPayment.suppliers.editSupplier")}
          </h2>
          <p className="sp-modal-subtitle">
            {t("supplierPayment.suppliers.formHint")}
          </p>
        </div>

        <form className="sp-modal-form" onSubmit={handleSubmit}>
          <div className="sp-form-grid">
            <label className="sp-field sp-field--full">
              <span className="sp-field-label">
                {t("supplierPayment.suppliers.fields.name")} *
              </span>
              <input
                name="name"
                type="text"
                required
                defaultValue={values.name}
                className="sp-field-input"
                autoFocus
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.suppliers.fields.code")}
              </span>
              <input
                name="code"
                type="text"
                defaultValue={values.code}
                className="sp-field-input"
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.suppliers.fields.country")}
              </span>
              <input
                name="country"
                type="text"
                defaultValue={values.country}
                className="sp-field-input"
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.suppliers.fields.defaultCurrency")} *
              </span>
              <select
                name="defaultCurrency"
                required
                defaultValue={values.defaultCurrency}
                className="sp-field-input"
              >
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
                <option value="GBP">GBP</option>
                <option value="MUR">MUR</option>
              </select>
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.suppliers.fields.defaultCreditDays")}
              </span>
              <input
                name="defaultCreditDays"
                type="number"
                min={0}
                step={1}
                defaultValue={values.defaultCreditDays}
                className="sp-field-input"
                placeholder={t("supplierPayment.suppliers.creditDaysPlaceholder")}
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.suppliers.fields.contactName")}
              </span>
              <input
                name="contactName"
                type="text"
                defaultValue={values.contactName}
                className="sp-field-input"
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.suppliers.fields.email")}
              </span>
              <input
                name="email"
                type="email"
                defaultValue={values.email}
                className="sp-field-input"
              />
            </label>

            <label className="sp-field">
              <span className="sp-field-label">
                {t("supplierPayment.suppliers.fields.phone")}
              </span>
              <input
                name="phone"
                type="tel"
                defaultValue={values.phone}
                className="sp-field-input"
              />
            </label>

            <label className="sp-field sp-field--full">
              <span className="sp-field-label">
                {t("supplierPayment.suppliers.fields.notes")}
              </span>
              <textarea
                name="notes"
                rows={3}
                defaultValue={values.notes}
                className="sp-field-input sp-field-textarea"
              />
            </label>

            <label className="sp-field sp-field--checkbox sp-field--full">
              <input
                name="isActive"
                type="checkbox"
                defaultChecked={values.isActive}
              />
              <span>{t("supplierPayment.suppliers.fields.isActive")}</span>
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

export { EMPTY_FORM as supplierFormEmptyValues };
