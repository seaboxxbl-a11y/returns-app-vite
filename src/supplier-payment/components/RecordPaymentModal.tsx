import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";
import { formatDisplayDate } from "../services/dueDateCalculator";
import type { SupplierInvoice } from "../types/invoice";
import type {
  PaymentAllocationRow,
  SupplierAllocation,
  SupplierPaymentFormValues,
} from "../types/payment";
import { PAID_VIA_OPTIONS } from "../types/payment";
import type { Supplier } from "../types/supplier";
import { SUPPLIER_CURRENCIES } from "../types/supplier";
import { roundMoney } from "../services/invoicePaymentStatus";
import { buildOpenInvoiceAllocationRows } from "../services/paymentService";

type Props = {
  open: boolean;
  supplier: Supplier;
  invoices: SupplierInvoice[];
  allocations: SupplierAllocation[];
  initialValues: SupplierPaymentFormValues;
  busy?: boolean;
  error?: string | null;
  proofFile?: File | null;
  onProofChange?: (file: File | null) => void;
  onClose: () => void;
  onSubmit: (
    values: SupplierPaymentFormValues,
    allocationAmounts: Record<string, number>
  ) => void;
};

type Step = "details" | "allocate";

function parseAmountInput(raw: string): number {
  const normalized = raw.replace(/,/g, "").trim();
  const value = Number(normalized);
  return Number.isFinite(value) ? value : 0;
}

export default function RecordPaymentModal({
  open,
  supplier,
  invoices,
  allocations,
  initialValues,
  busy = false,
  error,
  proofFile,
  onProofChange,
  onClose,
  onSubmit,
}: Props) {
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>("details");
  const [values, setValues] = useState(initialValues);
  const [allocationAmounts, setAllocationAmounts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setStep("details");
      setValues(initialValues);
      setAllocationAmounts({});
    }
  }, [open, initialValues]);

  const paymentAmount = useMemo(
    () => parseAmountInput(values.amount),
    [values.amount]
  );

  const openInvoices: PaymentAllocationRow[] = useMemo(() => {
    return buildOpenInvoiceAllocationRows(invoices, allocations, values.currency).map(
      (row) => ({
        ...row,
        amount: parseAmountInput(allocationAmounts[row.invoiceId] ?? ""),
      })
    );
  }, [invoices, allocations, values.currency, allocationAmounts]);

  const allocatedTotal = useMemo(
    () =>
      roundMoney(
        openInvoices.reduce(
          (sum, row) => sum + parseAmountInput(allocationAmounts[row.invoiceId] ?? ""),
          0
        )
      ),
    [openInvoices, allocationAmounts]
  );

  const unallocatedTotal = roundMoney(Math.max(0, paymentAmount - allocatedTotal));

  if (!open) return null;

  const handleDetailsNext = (event: FormEvent) => {
    event.preventDefault();
    if (paymentAmount <= 0) return;
    setStep("allocate");
  };

  const handleConfirm = () => {
    const amounts: Record<string, number> = {};
    for (const row of openInvoices) {
      const amount = parseAmountInput(allocationAmounts[row.invoiceId] ?? "");
      if (amount > 0) amounts[row.invoiceId] = amount;
    }
    onSubmit(values, amounts);
  };

  const allocationExceedsPayment = allocatedTotal - paymentAmount > 0.009;
  const hasInvalidAllocation = openInvoices.some((row) => {
    const amount = parseAmountInput(allocationAmounts[row.invoiceId] ?? "");
    return amount - row.remaining > 0.009;
  });

  return (
    <div
      className="sp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sp-record-payment-title"
      onClick={busy ? undefined : onClose}
    >
      <div className="sp-modal sp-modal--wide" onClick={(e) => e.stopPropagation()}>
        <div className="sp-modal-header">
          <h2 id="sp-record-payment-title" className="sp-modal-title">
            {t("supplierPayment.payments.record.title")}
          </h2>
          <button
            type="button"
            className="sp-modal-close"
            onClick={onClose}
            disabled={busy}
            aria-label={t("common.close")}
          >
            ×
          </button>
        </div>

        {step === "details" ? (
          <form onSubmit={handleDetailsNext} className="sp-modal-body">
            <p className="sp-form-hint">{t("supplierPayment.payments.record.detailsHint")}</p>

            <div className="sp-form-grid">
              <label className="sp-field">
                <span className="sp-field-label">
                  {t("supplierPayment.transactions.invoice.fields.supplier")}
                </span>
                <input
                  type="text"
                  className="sp-field-input"
                  value={supplier.name}
                  readOnly
                  disabled
                />
              </label>

              <label className="sp-field">
                <span className="sp-field-label">
                  {t("supplierPayment.payments.fields.paymentDate")}
                </span>
                <input
                  type="date"
                  className="sp-field-input"
                  value={values.paymentDate}
                  required
                  disabled={busy}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, paymentDate: e.target.value }))
                  }
                />
              </label>

              <label className="sp-field">
                <span className="sp-field-label">
                  {t("supplierPayment.payments.fields.amount")}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  className="sp-field-input"
                  value={values.amount}
                  required
                  disabled={busy}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, amount: e.target.value }))
                  }
                />
              </label>

              <label className="sp-field">
                <span className="sp-field-label">
                  {t("supplierPayment.transactions.invoice.fields.currency")}
                </span>
                <select
                  className="sp-field-input"
                  value={values.currency}
                  disabled={busy}
                  onChange={(e) =>
                    setValues((prev) => ({
                      ...prev,
                      currency: e.target.value as typeof values.currency,
                    }))
                  }
                >
                  {SUPPLIER_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sp-field">
                <span className="sp-field-label">
                  {t("supplierPayment.payments.fields.paidVia")}
                </span>
                <select
                  className="sp-field-input"
                  value={values.paidVia}
                  disabled={busy}
                  onChange={(e) =>
                    setValues((prev) => ({
                      ...prev,
                      paidVia: e.target.value as typeof values.paidVia,
                    }))
                  }
                >
                  {PAID_VIA_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sp-field">
                <span className="sp-field-label">
                  {t("supplierPayment.payments.fields.paymentReference")}
                </span>
                <input
                  type="text"
                  className="sp-field-input"
                  value={values.paymentReference}
                  disabled={busy}
                  onChange={(e) =>
                    setValues((prev) => ({
                      ...prev,
                      paymentReference: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="sp-field sp-field--full">
                <span className="sp-field-label">
                  {t("supplierPayment.transactions.invoice.fields.notes")}
                </span>
                <textarea
                  className="sp-field-input sp-field-textarea"
                  rows={2}
                  value={values.notes}
                  disabled={busy}
                  onChange={(e) =>
                    setValues((prev) => ({ ...prev, notes: e.target.value }))
                  }
                />
              </label>

              {onProofChange ? (
                <label className="sp-field sp-field--full">
                  <span className="sp-field-label">
                    {t("supplierPayment.payments.fields.paymentProof")}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    className="sp-field-input"
                    disabled={busy}
                    onChange={(e) => onProofChange(e.target.files?.[0] ?? null)}
                  />
                  {proofFile ? (
                    <span className="sp-file-name">{proofFile.name}</span>
                  ) : null}
                </label>
              ) : null}
            </div>

            {error ? (
              <p className="sp-form-error" role="alert">
                {error}
              </p>
            ) : null}

            <div className="sp-modal-footer">
              <button
                type="button"
                className="sbx-btn sbx-btn--secondary"
                onClick={onClose}
                disabled={busy}
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                className="sbx-btn sbx-btn--primary"
                disabled={busy || paymentAmount <= 0}
              >
                {t("supplierPayment.payments.record.continueToAllocate")}
              </button>
            </div>
          </form>
        ) : (
          <div className="sp-modal-body">
            <p className="sp-form-hint">{t("supplierPayment.payments.record.allocateHint")}</p>

            <div className="sp-allocation-summary">
              <div>
                <span className="sp-allocation-label">
                  {t("supplierPayment.payments.fields.paymentAmount")}
                </span>
                <strong className="tabular-nums">
                  {values.currency}{" "}
                  {paymentAmount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </div>
              <div>
                <span className="sp-allocation-label">
                  {t("supplierPayment.payments.fields.allocated")}
                </span>
                <strong className="tabular-nums">
                  {values.currency}{" "}
                  {allocatedTotal.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </div>
              <div>
                <span className="sp-allocation-label">
                  {t("supplierPayment.payments.fields.unallocated")}
                </span>
                <strong className="tabular-nums">
                  {values.currency}{" "}
                  {unallocatedTotal.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </div>
            </div>

            {openInvoices.length === 0 ? (
              <div className="sp-empty-state sp-empty-state--compact">
                <p>{t("supplierPayment.payments.record.noOpenInvoices")}</p>
              </div>
            ) : (
              <div className="sp-table-wrap">
                <table className="sp-table sp-table--compact">
                  <thead>
                    <tr>
                      <th>{t("supplierPayment.transactions.invoice.fields.invoiceNumber")}</th>
                      <th>{t("supplierPayment.transactions.invoice.fields.invoiceDate")}</th>
                      <th>{t("supplierPayment.transactions.invoice.fields.finalDueDate")}</th>
                      <th>{t("supplierPayment.payments.allocate.originalAmount")}</th>
                      <th>{t("supplierPayment.payments.allocate.alreadyPaid")}</th>
                      <th>{t("supplierPayment.payments.allocate.remaining")}</th>
                      <th>{t("supplierPayment.payments.allocate.allocationAmount")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openInvoices.map((row) => {
                      const inputValue = allocationAmounts[row.invoiceId] ?? "";
                      const inputAmount = parseAmountInput(inputValue);
                      const invalid = inputAmount - row.remaining > 0.009;
                      return (
                        <tr key={row.invoiceId}>
                          <td>{row.invoiceNumber}</td>
                          <td>{formatDisplayDate(row.invoiceDate)}</td>
                          <td>{formatDisplayDate(row.dueDate)}</td>
                          <td className="tabular-nums">
                            {row.currency}{" "}
                            {row.originalAmount.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                          <td className="tabular-nums">
                            {row.currency}{" "}
                            {row.alreadyPaid.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                          <td className="tabular-nums">
                            {row.currency}{" "}
                            {row.remaining.toLocaleString(undefined, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </td>
                          <td>
                            <input
                              type="text"
                              inputMode="decimal"
                              className={`sp-field-input sp-allocation-input${
                                invalid ? " sp-field-input--error" : ""
                              }`}
                              value={inputValue}
                              disabled={busy}
                              placeholder="0.00"
                              onChange={(e) =>
                                setAllocationAmounts((prev) => ({
                                  ...prev,
                                  [row.invoiceId]: e.target.value,
                                }))
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {error ? (
              <p className="sp-form-error" role="alert">
                {error}
              </p>
            ) : null}
            {allocationExceedsPayment ? (
              <p className="sp-form-error" role="alert">
                {t("supplierPayment.payments.errors.allocationExceedsPayment")}
              </p>
            ) : null}
            {hasInvalidAllocation ? (
              <p className="sp-form-error" role="alert">
                {t("supplierPayment.payments.errors.allocationExceedsInvoice")}
              </p>
            ) : null}

            <div className="sp-modal-footer">
              <button
                type="button"
                className="sbx-btn sbx-btn--secondary"
                onClick={() => setStep("details")}
                disabled={busy}
              >
                {t("supplierPayment.payments.record.backToDetails")}
              </button>
              <button
                type="button"
                className="sbx-btn sbx-btn--primary"
                disabled={
                  busy ||
                  paymentAmount <= 0 ||
                  allocationExceedsPayment ||
                  hasInvalidAllocation
                }
                onClick={handleConfirm}
              >
                {busy
                  ? t("supplierPayment.payments.record.saving")
                  : t("supplierPayment.payments.record.confirmPayment")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
