import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import RouteFallback from "../../ui/components/RouteFallback";
import { useStatementDocuments } from "../hooks/useStatementDocuments";
import { useSupplierTransactions } from "../hooks/useSupplierTransactions";
import { useSuppliers } from "../hooks/useSuppliers";
import { formatDisplayDate } from "../services/dueDateCalculator";
import {
  buildStatementOfAccountData,
  defaultStatementFromDate,
  defaultStatementToDate,
  isSupplierCreditBalance,
  supplierStatementCurrencies,
  validateStatementDateRange,
} from "../services/statementDataBuilder";
import { generateAndSaveStatementOfAccount } from "../services/statementService";
import type { SupplierCurrency } from "../types/supplier";
import type { StatementDocumentRecord } from "../types/statement";

type Props = {
  onGenerated?: (doc: StatementDocumentRecord) => void;
};

function formatMoney(currency: string, amount: number): string {
  const abs = Math.abs(amount).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return isSupplierCreditBalance(amount) ? `(${currency} ${abs})` : `${currency} ${abs}`;
}

function matchesSearch(row: StatementDocumentRecord, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    row.supplierName.toLowerCase().includes(q) ||
    row.referenceNumber.toLowerCase().includes(q) ||
    row.currency.toLowerCase().includes(q)
  );
}

export default function StatementOfAccountPanel({ onGenerated }: Props) {
  const { t } = useTranslation();
  const { suppliers } = useSuppliers();
  const { documents, loading, error } = useStatementDocuments();

  const [supplierId, setSupplierId] = useState("");
  const [fromDate, setFromDate] = useState(defaultStatementFromDate);
  const [toDate, setToDate] = useState(defaultStatementToDate);
  const [currency, setCurrency] = useState<SupplierCurrency>("EUR");
  const [search, setSearch] = useState("");
  const [filterFromDate, setFilterFromDate] = useState("");
  const [filterToDate, setFilterToDate] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    invoices,
    adjustments,
    payments,
    allocations,
    loading: txLoading,
    error: txError,
  } = useSupplierTransactions(supplierId || undefined);

  const supplierById = useMemo(
    () => new Map(suppliers.map((row) => [row.id, row])),
    [suppliers]
  );

  const selectedSupplier = supplierId ? supplierById.get(supplierId) : undefined;

  const availableCurrencies = useMemo(() => {
    if (!supplierId) return [] as string[];
    return supplierStatementCurrencies(supplierId, invoices, adjustments, payments);
  }, [supplierId, invoices, adjustments, payments]);

  useEffect(() => {
    if (!supplierId || availableCurrencies.length === 0) return;
    if (!availableCurrencies.includes(currency)) {
      const preferred =
        selectedSupplier?.defaultCurrency &&
        availableCurrencies.includes(selectedSupplier.defaultCurrency)
          ? selectedSupplier.defaultCurrency
          : availableCurrencies[0];
      setCurrency(preferred as SupplierCurrency);
    }
  }, [supplierId, availableCurrencies, currency, selectedSupplier?.defaultCurrency]);

  const dateValidationError = useMemo(
    () => validateStatementDateRange(fromDate, toDate),
    [fromDate, toDate]
  );

  const previewData = useMemo(() => {
    if (!selectedSupplier || dateValidationError) return null;
    return buildStatementOfAccountData("PREVIEW", new Date().toISOString(), {
      supplier: selectedSupplier,
      fromDate,
      toDate,
      currency,
      invoices,
      adjustments,
      payments,
      allocations,
    });
  }, [
    selectedSupplier,
    dateValidationError,
    fromDate,
    toDate,
    currency,
    invoices,
    adjustments,
    payments,
    allocations,
  ]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((row) => {
      if (!matchesSearch(row, search)) return false;
      if (supplierId && row.supplierId !== supplierId) return false;
      if (filterFromDate && row.toDate < filterFromDate) return false;
      if (filterToDate && row.fromDate > filterToDate) return false;
      return true;
    });
  }, [documents, search, supplierId, filterFromDate, filterToDate]);

  const handlePreview = () => {
    setActionError(null);
    if (!selectedSupplier) {
      setActionError(t("supplierPayment.statement.selectSupplierRequired"));
      return;
    }
    if (dateValidationError) {
      setActionError(dateValidationError);
      return;
    }
    setShowPreview(true);
  };

  const handleGenerate = async () => {
    if (!selectedSupplier || !previewData) return;

    const existing = documents.filter(
      (row) =>
        row.supplierId === selectedSupplier.id &&
        row.fromDate === fromDate &&
        row.toDate === toDate &&
        row.currency === currency
    );
    if (existing.length > 0) {
      const proceed = window.confirm(
        t("supplierPayment.statement.existingConfirm").replace(
          "{reference}",
          existing[0].referenceNumber
        )
      );
      if (!proceed) return;
    }

    setBusy(true);
    setActionError(null);
    setSuccessMessage(null);
    try {
      const doc = await generateAndSaveStatementOfAccount({
        supplier: selectedSupplier,
        fromDate,
        toDate,
        currency,
        invoices,
        adjustments,
        payments,
        allocations,
      });
      setSuccessMessage(
        t("supplierPayment.statement.generatedSuccess").replace(
          "{reference}",
          doc.referenceNumber
        )
      );
      onGenerated?.(doc);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : t("supplierPayment.statement.generateFailed")
      );
    } finally {
      setBusy(false);
    }
  };

  const closingLabel = previewData && isSupplierCreditBalance(previewData.closingBalance)
    ? t("supplierPayment.statement.supplierCredit")
    : t("supplierPayment.statement.closingBalance");

  return (
    <div className="sp-remittance-panel">
      <section className="sp-panel sbx-card">
        <h2 className="sp-section-title">{t("supplierPayment.statement.generateTitle")}</h2>
        <p className="sp-form-hint">{t("supplierPayment.statement.generateHint")}</p>

        <div className="sp-form-grid sp-form-grid--compact">
          <label className="sp-field">
            <span className="sp-field-label">
              {t("supplierPayment.transactions.invoice.fields.supplier")}
            </span>
            <select
              className="sp-field-input"
              value={supplierId}
              disabled={busy}
              onChange={(e) => {
                setSupplierId(e.target.value);
                setShowPreview(false);
              }}
            >
              <option value="">{t("supplierPayment.remittance.selectSupplier")}</option>
              {suppliers
                .filter((row) => row.isActive)
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
            </select>
          </label>

          <label className="sp-field">
            <span className="sp-field-label">{t("supplierPayment.statement.fromDate")}</span>
            <input
              type="date"
              className="sp-field-input"
              value={fromDate}
              disabled={busy || !supplierId}
              onChange={(e) => {
                setFromDate(e.target.value);
                setShowPreview(false);
              }}
            />
          </label>

          <label className="sp-field">
            <span className="sp-field-label">{t("supplierPayment.statement.toDate")}</span>
            <input
              type="date"
              className="sp-field-input"
              value={toDate}
              disabled={busy || !supplierId}
              onChange={(e) => {
                setToDate(e.target.value);
                setShowPreview(false);
              }}
            />
          </label>

          <label className="sp-field">
            <span className="sp-field-label">{t("supplierPayment.statement.currency")}</span>
            <select
              className="sp-field-input"
              value={currency}
              disabled={busy || !supplierId || availableCurrencies.length === 0}
              onChange={(e) => {
                setCurrency(e.target.value as SupplierCurrency);
                setShowPreview(false);
              }}
            >
              {availableCurrencies.length === 0 ? (
                <option value={currency}>{currency}</option>
              ) : (
                availableCurrencies.map((row) => (
                  <option key={row} value={row}>
                    {row}
                  </option>
                ))
              )}
            </select>
          </label>
        </div>

        {supplierId && availableCurrencies.length === 0 && !txLoading ? (
          <p className="sp-form-hint">{t("supplierPayment.statement.noTransactions")}</p>
        ) : null}

        {previewData?.hasExcludedCurrencies ? (
          <p className="sp-hierarchy-note">{t("supplierPayment.statement.currencyExcluded")}</p>
        ) : null}

        {dateValidationError ? (
          <p className="sp-form-error" role="alert">
            {dateValidationError}
          </p>
        ) : null}

        {txError ? (
          <p className="sp-form-error" role="alert">
            {txError}
          </p>
        ) : null}

        <div className="sp-doc-capture-actions sp-doc-capture-actions--primary">
          <button
            type="button"
            className="sbx-btn sbx-btn--secondary sp-doc-btn-large"
            disabled={busy || !supplierId || Boolean(dateValidationError) || txLoading}
            onClick={handlePreview}
          >
            {txLoading ? t("common.loading") : t("supplierPayment.statement.previewAction")}
          </button>
          <button
            type="button"
            className="sbx-btn sbx-btn--primary sp-doc-btn-large"
            disabled={busy || !showPreview || !previewData}
            onClick={() => void handleGenerate()}
          >
            {busy
              ? t("supplierPayment.statement.generating")
              : t("supplierPayment.statement.generateAction")}
          </button>
        </div>

        {showPreview && previewData ? (
          <div className="sp-remittance-preview">
            <h3 className="sp-remittance-preview-title">
              {t("supplierPayment.statement.previewTitle")}
            </h3>
            <dl className="sp-detail-grid sp-detail-grid--compact">
              <div>
                <dt>{t("supplierPayment.statement.openingBalance")}</dt>
                <dd className="tabular-nums">
                  {formatMoney(previewData.currency, previewData.openingBalance)}
                </dd>
              </div>
              <div>
                <dt>{t("supplierPayment.statement.totalInvoices")}</dt>
                <dd className="tabular-nums">
                  {formatMoney(previewData.currency, previewData.totalInvoices)}
                </dd>
              </div>
              <div>
                <dt>{t("supplierPayment.statement.totalCreditNotes")}</dt>
                <dd className="tabular-nums">
                  {formatMoney(previewData.currency, previewData.totalCreditNotes)}
                </dd>
              </div>
              <div>
                <dt>{t("supplierPayment.statement.totalGifts")}</dt>
                <dd className="tabular-nums">
                  {formatMoney(previewData.currency, previewData.totalGifts)}
                </dd>
              </div>
              <div>
                <dt>{t("supplierPayment.statement.totalPayments")}</dt>
                <dd className="tabular-nums">
                  {formatMoney(previewData.currency, previewData.totalPayments)}
                </dd>
              </div>
              <div>
                <dt>{closingLabel}</dt>
                <dd className="tabular-nums">
                  {formatMoney(previewData.currency, previewData.closingBalance)}
                </dd>
              </div>
              {previewData.unallocatedPayments > 0 ? (
                <div>
                  <dt>{t("supplierPayment.statement.unallocatedPayments")}</dt>
                  <dd className="tabular-nums">
                    {formatMoney(previewData.currency, previewData.unallocatedPayments)}
                  </dd>
                </div>
              ) : null}
            </dl>
            <div className="sp-table-wrap">
              <table className="sp-table sp-table--compact">
                <thead>
                  <tr>
                    <th>{t("supplierPayment.statement.columns.date")}</th>
                    <th>{t("supplierPayment.statement.columns.type")}</th>
                    <th>{t("supplierPayment.statement.columns.reference")}</th>
                    <th>{t("supplierPayment.statement.columns.debit")}</th>
                    <th>{t("supplierPayment.statement.columns.credit")}</th>
                    <th>{t("supplierPayment.statement.columns.balance")}</th>
                  </tr>
                </thead>
                <tbody>
                  {previewData.lines.map((line, index) => (
                    <tr
                      key={`${line.kind}-${line.date}-${line.reference}-${index}`}
                      className={
                        line.kind === "opening" || line.kind === "closing"
                          ? "sp-statement-summary-row"
                          : undefined
                      }
                    >
                      <td>
                        {line.kind === "opening" || line.kind === "closing"
                          ? ""
                          : formatDisplayDate(line.date)}
                      </td>
                      <td>{line.typeLabel}</td>
                      <td>{line.reference}</td>
                      <td className="tabular-nums">
                        {line.debit > 0 ? formatMoney(previewData.currency, line.debit) : ""}
                      </td>
                      <td className="tabular-nums">
                        {line.credit > 0 ? formatMoney(previewData.currency, line.credit) : ""}
                      </td>
                      <td className="tabular-nums">
                        {formatMoney(previewData.currency, line.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {successMessage ? (
          <p className="sp-success-message" role="status">
            {successMessage}
          </p>
        ) : null}
        {actionError ? (
          <p className="sp-form-error" role="alert">
            {actionError}
          </p>
        ) : null}
      </section>

      <section className="sp-panel sbx-card">
        <h2 className="sp-section-title">{t("supplierPayment.statement.recentTitle")}</h2>
        <div className="sp-toolbar sp-toolbar--stacked">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("supplierPayment.statement.searchPlaceholder")}
            className="sp-field-input sp-search-input"
          />
          <div className="sp-form-grid sp-form-grid--compact">
            <label className="sp-field">
              <span className="sp-field-label">{t("supplierPayment.statement.filterFrom")}</span>
              <input
                type="date"
                className="sp-field-input"
                value={filterFromDate}
                onChange={(e) => setFilterFromDate(e.target.value)}
              />
            </label>
            <label className="sp-field">
              <span className="sp-field-label">{t("supplierPayment.statement.filterTo")}</span>
              <input
                type="date"
                className="sp-field-input"
                value={filterToDate}
                onChange={(e) => setFilterToDate(e.target.value)}
              />
            </label>
          </div>
        </div>

        {loading ? (
          <RouteFallback label={t("common.loading")} />
        ) : error ? (
          <p className="sp-form-error" role="alert">
            {error}
          </p>
        ) : filteredDocuments.length === 0 ? (
          <div className="sp-empty-state sp-empty-state--compact">
            <p>{t("supplierPayment.statement.empty")}</p>
          </div>
        ) : (
          <div className="sp-table-wrap">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>{t("supplierPayment.statement.columns.reference")}</th>
                  <th>{t("supplierPayment.transactions.invoice.fields.supplier")}</th>
                  <th>{t("supplierPayment.statement.columns.period")}</th>
                  <th>{t("supplierPayment.statement.currency")}</th>
                  <th>{t("supplierPayment.remittance.columns.generatedAt")}</th>
                  <th>{t("supplierPayment.remittance.columns.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocuments.map((row) => (
                  <tr key={row.id}>
                    <td>{row.referenceNumber}</td>
                    <td>
                      <Link
                        to={`/supplier-payment/suppliers/${row.supplierId}`}
                        className="sp-table-link-inline"
                      >
                        {row.supplierName}
                      </Link>
                    </td>
                    <td>
                      {formatDisplayDate(row.fromDate)} — {formatDisplayDate(row.toDate)}
                    </td>
                    <td>{row.currency}</td>
                    <td>{formatDisplayDate(row.generatedAt.slice(0, 10))}</td>
                    <td>
                      <div className="sp-doc-capture-actions">
                        <a
                          href={row.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sbx-btn sbx-btn--secondary sp-doc-btn-compact"
                        >
                          {t("supplierPayment.remittance.viewPdf")}
                        </a>
                        <a
                          href={row.fileUrl}
                          download={`${row.referenceNumber}.pdf`}
                          className="sbx-btn sbx-btn--secondary sp-doc-btn-compact"
                        >
                          {t("supplierPayment.remittance.downloadPdf")}
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
