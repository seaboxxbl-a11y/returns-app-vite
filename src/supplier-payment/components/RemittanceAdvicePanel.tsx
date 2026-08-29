import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import RouteFallback from "../../ui/components/RouteFallback";
import { useAllAllocations } from "../hooks/useAllAllocations";
import { useAllInvoices } from "../hooks/useAllInvoices";
import { useAllPayments } from "../hooks/useAllPayments";
import { useRemittanceDocuments } from "../hooks/useRemittanceDocuments";
import { useSuppliers } from "../hooks/useSuppliers";
import { formatDisplayDate } from "../services/dueDateCalculator";
import { buildRemittanceAdviceData } from "../services/remittanceDataBuilder";
import {
  canGenerateRemittance,
  generateAndSaveRemittanceAdvice,
} from "../services/remittanceService";
import type { SupplierPaymentDocument } from "../types/remittance";

type Props = {
  onGenerated?: (doc: SupplierPaymentDocument) => void;
};

function matchesSearch(row: SupplierPaymentDocument, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    row.supplierName.toLowerCase().includes(q) ||
    row.referenceNumber.toLowerCase().includes(q) ||
    row.paymentId.toLowerCase().includes(q)
  );
}

export default function RemittanceAdvicePanel({ onGenerated }: Props) {
  const { t } = useTranslation();
  const { suppliers } = useSuppliers();
  const { payments } = useAllPayments();
  const { invoices } = useAllInvoices();
  const { allocations } = useAllAllocations();
  const { documents, loading, error } = useRemittanceDocuments();

  const [supplierId, setSupplierId] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const supplierById = useMemo(
    () => new Map(suppliers.map((row) => [row.id, row])),
    [suppliers]
  );

  const paymentById = useMemo(
    () => new Map(payments.map((row) => [row.id, row])),
    [payments]
  );

  const eligiblePayments = useMemo(() => {
    return payments.filter((payment) => {
      if (payment.status !== "active") return false;
      if (supplierId && payment.supplierId !== supplierId) return false;
      return canGenerateRemittance(
        payment,
        allocations.filter((row) => row.supplierId === payment.supplierId)
      );
    });
  }, [payments, allocations, supplierId]);

  const selectedPayment = paymentId ? paymentById.get(paymentId) : undefined;
  const selectedSupplier = supplierId ? supplierById.get(supplierId) : undefined;

  const previewData = useMemo(() => {
    if (!selectedPayment || !selectedSupplier) return null;
    const paymentAllocations = allocations.filter(
      (row) => row.paymentId === selectedPayment.id
    );
    if (!canGenerateRemittance(selectedPayment, paymentAllocations)) return null;

    const invoicesById = new Map(invoices.map((row) => [row.id, row]));
    const activeAllocations = allocations.filter((row) => row.status === "active");

    return buildRemittanceAdviceData(
      "PREVIEW",
      new Date().toISOString(),
      selectedSupplier,
      selectedPayment,
      paymentAllocations,
      invoicesById,
      activeAllocations
    );
  }, [selectedPayment, selectedSupplier, allocations, invoices]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((row) => {
      if (!matchesSearch(row, search)) return false;
      if (supplierId && row.supplierId !== supplierId) return false;
      if (paymentId && row.paymentId !== paymentId) return false;
      return true;
    });
  }, [documents, search, supplierId, paymentId]);

  const handleGenerate = async (forceNew: boolean) => {
    if (!selectedPayment || !selectedSupplier) return;

    const existing = documents.filter((row) => row.paymentId === selectedPayment.id);
    if (existing.length > 0 && !forceNew) {
      const proceed = window.confirm(
        t("supplierPayment.remittance.existingConfirm").replace(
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
      const paymentAllocations = allocations.filter(
        (row) => row.paymentId === selectedPayment.id
      );
      const doc = await generateAndSaveRemittanceAdvice({
        supplier: selectedSupplier,
        payment: selectedPayment,
        paymentAllocations,
        invoices,
        allActiveAllocations: allocations.filter((row) => row.status === "active"),
      });
      setSuccessMessage(
        t("supplierPayment.remittance.generatedSuccess").replace(
          "{reference}",
          doc.referenceNumber
        )
      );
      onGenerated?.(doc);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : t("supplierPayment.remittance.generateFailed")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sp-remittance-panel">
      <section className="sp-panel sbx-card">
        <h2 className="sp-section-title">{t("supplierPayment.remittance.generateTitle")}</h2>
        <p className="sp-form-hint">{t("supplierPayment.remittance.generateHint")}</p>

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
                setPaymentId("");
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
            <span className="sp-field-label">{t("supplierPayment.remittance.selectPayment")}</span>
            <select
              className="sp-field-input"
              value={paymentId}
              disabled={busy || !supplierId}
              onChange={(e) => setPaymentId(e.target.value)}
            >
              <option value="">{t("supplierPayment.remittance.selectPaymentPlaceholder")}</option>
              {eligiblePayments.map((row) => (
                <option key={row.id} value={row.id}>
                  {formatDisplayDate(row.paymentDate)} — {row.currency}{" "}
                  {row.amount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                  {row.paymentReference ? ` (${row.paymentReference})` : ""}
                </option>
              ))}
            </select>
          </label>
        </div>

        {selectedPayment && !previewData ? (
          <p className="sp-form-error" role="alert">
            {t("supplierPayment.remittance.noAllocations")}
          </p>
        ) : null}

        {previewData ? (
          <div className="sp-remittance-preview">
            <h3 className="sp-remittance-preview-title">
              {t("supplierPayment.remittance.previewTitle")}
            </h3>
            <dl className="sp-detail-grid sp-detail-grid--compact">
              <div>
                <dt>{t("supplierPayment.payments.fields.paymentAmount")}</dt>
                <dd className="tabular-nums">
                  {previewData.currency}{" "}
                  {previewData.paymentAmount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </dd>
              </div>
              <div>
                <dt>{t("supplierPayment.payments.fields.allocated")}</dt>
                <dd className="tabular-nums">
                  {previewData.currency}{" "}
                  {previewData.allocatedAmount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </dd>
              </div>
              <div>
                <dt>{t("supplierPayment.payments.fields.unallocated")}</dt>
                <dd className="tabular-nums">
                  {previewData.currency}{" "}
                  {previewData.unallocatedAmount.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </dd>
              </div>
            </dl>
            <div className="sp-table-wrap">
              <table className="sp-table sp-table--compact">
                <thead>
                  <tr>
                    <th>{t("supplierPayment.transactions.invoice.fields.invoiceNumber")}</th>
                    <th>{t("supplierPayment.remittance.columns.invoiceAmount")}</th>
                    <th>{t("supplierPayment.remittance.columns.amountAllocated")}</th>
                    <th>{t("supplierPayment.payments.allocate.remaining")}</th>
                  </tr>
                </thead>
                <tbody>
                  {previewData.lines.map((line) => (
                    <tr key={line.invoiceId}>
                      <td>{line.invoiceNumber}</td>
                      <td className="tabular-nums">
                        {previewData.currency}{" "}
                        {line.invoiceAmount.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="tabular-nums">
                        {previewData.currency}{" "}
                        {line.amountAllocated.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="tabular-nums">
                        {previewData.currency}{" "}
                        {line.remaining.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        <div className="sp-doc-capture-actions sp-doc-capture-actions--primary">
          <button
            type="button"
            className="sbx-btn sbx-btn--primary sp-doc-btn-large"
            disabled={busy || !previewData}
            onClick={() => void handleGenerate(false)}
          >
            {busy
              ? t("supplierPayment.remittance.generating")
              : t("supplierPayment.remittance.generateAction")}
          </button>
          {selectedPayment &&
          documents.some((row) => row.paymentId === selectedPayment.id) ? (
            <button
              type="button"
              className="sbx-btn sbx-btn--secondary sp-doc-btn-large"
              disabled={busy || !previewData}
              onClick={() => void handleGenerate(true)}
            >
              {t("supplierPayment.remittance.generateNewVersion")}
            </button>
          ) : null}
        </div>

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
        <h2 className="sp-section-title">{t("supplierPayment.remittance.recentTitle")}</h2>
        <div className="sp-toolbar sp-toolbar--stacked">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("supplierPayment.remittance.searchPlaceholder")}
            className="sp-field-input sp-search-input"
          />
        </div>

        {loading ? (
          <RouteFallback label={t("common.loading")} />
        ) : error ? (
          <p className="sp-form-error" role="alert">
            {error}
          </p>
        ) : filteredDocuments.length === 0 ? (
          <div className="sp-empty-state sp-empty-state--compact">
            <p>{t("supplierPayment.remittance.empty")}</p>
          </div>
        ) : (
          <div className="sp-table-wrap">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>{t("supplierPayment.remittance.columns.reference")}</th>
                  <th>{t("supplierPayment.transactions.invoice.fields.supplier")}</th>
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
                        <Link
                          to={`/supplier-payment/payments/${row.paymentId}`}
                          className="sbx-btn sbx-btn--secondary sp-doc-btn-compact"
                        >
                          {t("supplierPayment.remittance.openPayment")}
                        </Link>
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
