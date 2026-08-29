import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import RouteFallback from "../../ui/components/RouteFallback";
import SupplierPaymentWorkspaceLayout from "../components/SupplierPaymentWorkspaceLayout";
import { usePayment } from "../hooks/usePayment";
import { useAllInvoices } from "../hooks/useAllInvoices";
import { useAllAllocations } from "../hooks/useAllAllocations";
import { usePaymentRemittances } from "../hooks/usePaymentRemittances";
import { useSupplier } from "../hooks/useSupplier";
import { formatDisplayDate } from "../services/dueDateCalculator";
import { voidSupplierPayment } from "../services/paymentService";
import {
  canGenerateRemittance,
  generateAndSaveRemittanceAdvice,
} from "../services/remittanceService";
import { roundMoney } from "../services/invoicePaymentStatus";

export default function PaymentDetailPage() {
  const { t } = useTranslation();
  const { paymentId } = useParams<{ paymentId: string }>();
  const { payment, allocations, loading, error } = usePayment(paymentId);
  const { invoices } = useAllInvoices();
  const { allocations: allAllocations } = useAllAllocations();
  const { supplier } = useSupplier(payment?.supplierId);
  const {
    documents: remittances,
    loading: remittanceLoading,
    error: remittanceError,
  } = usePaymentRemittances(paymentId);
  const [busy, setBusy] = useState(false);
  const [remittanceBusy, setRemittanceBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const invoiceById = useMemo(() => {
    return new Map(invoices.map((row) => [row.id, row]));
  }, [invoices]);

  const activeAllocations = useMemo(
    () => allocations.filter((row) => row.status === "active"),
    [allocations]
  );

  const allocatedTotal = useMemo(
    () => roundMoney(activeAllocations.reduce((sum, row) => sum + row.amount, 0)),
    [activeAllocations]
  );

  const unallocatedTotal = payment
    ? roundMoney(Math.max(0, payment.amount - allocatedTotal))
    : 0;

  const remittanceAllowed = canGenerateRemittance(payment, allocations);

  const handleGenerateRemittance = async (forceNew: boolean) => {
    if (!payment || !supplier) return;

    if (remittances.length > 0 && !forceNew) {
      const proceed = window.confirm(
        t("supplierPayment.remittance.existingConfirm").replace(
          "{reference}",
          remittances[0].referenceNumber
        )
      );
      if (!proceed) return;
    }

    setRemittanceBusy(true);
    setActionError(null);
    setSuccessMessage(null);
    try {
      const doc = await generateAndSaveRemittanceAdvice({
        supplier,
        payment,
        paymentAllocations: allocations,
        invoices,
        allActiveAllocations: allAllocations.filter((row) => row.status === "active"),
      });
      setSuccessMessage(
        t("supplierPayment.remittance.generatedSuccess").replace(
          "{reference}",
          doc.referenceNumber
        )
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : t("supplierPayment.remittance.generateFailed")
      );
    } finally {
      setRemittanceBusy(false);
    }
  };

  if (loading) {
    return (
      <SupplierPaymentWorkspaceLayout
        title={t("supplierPayment.pages.payments.title")}
        subtitle={t("common.loading")}
      >
        <RouteFallback label={t("common.loading")} />
      </SupplierPaymentWorkspaceLayout>
    );
  }

  if (error || !payment) {
    return (
      <SupplierPaymentWorkspaceLayout
        title={t("supplierPayment.pages.payments.title")}
        subtitle={t("supplierPayment.payments.notFound")}
      >
        <section className="sp-panel sbx-card sp-empty-state">
          <p>{error ?? t("supplierPayment.payments.notFound")}</p>
          <Link to="/supplier-payment/payments" className="sbx-btn sbx-btn--secondary">
            {t("supplierPayment.payments.backToList")}
          </Link>
        </section>
      </SupplierPaymentWorkspaceLayout>
    );
  }

  const handleVoid = async () => {
    const confirmed = window.confirm(t("supplierPayment.payments.void.confirm"));
    if (!confirmed) return;

    setBusy(true);
    setActionError(null);
    setSuccessMessage(null);
    try {
      await voidSupplierPayment(payment.id);
      setSuccessMessage(t("supplierPayment.payments.void.success"));
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : t("supplierPayment.payments.void.failed")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SupplierPaymentWorkspaceLayout
      title={payment.paymentReference ?? payment.paidVia}
      subtitle={payment.supplierName}
      toolbar={
        <div className="sp-detail-toolbar">
          <Link to="/supplier-payment/payments" className="sbx-btn sbx-btn--secondary">
            {t("supplierPayment.payments.backToList")}
          </Link>
          <Link
            to={`/supplier-payment/suppliers/${payment.supplierId}`}
            className="sbx-btn sbx-btn--secondary"
          >
            {t("supplierPayment.transactions.invoice.backToSupplier")}
          </Link>
          {payment.status === "active" ? (
            <button
              type="button"
              className="sbx-btn sbx-btn--secondary sp-btn-danger"
              disabled={busy}
              onClick={() => void handleVoid()}
            >
              {t("supplierPayment.payments.void.action")}
            </button>
          ) : null}
        </div>
      }
    >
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

      <section className="sp-panel sbx-card">
        <dl className="sp-detail-grid">
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.supplier")}</dt>
            <dd>
              <Link
                to={`/supplier-payment/suppliers/${payment.supplierId}`}
                className="sp-table-link-inline"
              >
                {payment.supplierName}
              </Link>
            </dd>
          </div>
          <div>
            <dt>{t("supplierPayment.payments.fields.paymentDate")}</dt>
            <dd>{formatDisplayDate(payment.paymentDate)}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.payments.fields.amount")}</dt>
            <dd className="tabular-nums">
              {payment.currency}{" "}
              {payment.amount.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </dd>
          </div>
          <div>
            <dt>{t("supplierPayment.payments.fields.paidVia")}</dt>
            <dd>{payment.paidVia}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.payments.fields.paymentReference")}</dt>
            <dd>{payment.paymentReference ?? "—"}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.statusKinds.recordStatus")}</dt>
            <dd>
              {payment.status === "void"
                ? t("supplierPayment.payments.status.void")
                : t("supplierPayment.payments.status.recorded")}
            </dd>
          </div>
          {payment.notes ? (
            <div className="sp-detail-notes">
              <dt>{t("supplierPayment.transactions.invoice.fields.notes")}</dt>
              <dd>{payment.notes}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      {payment.paymentProofFileUrl ? (
        <section className="sp-panel sbx-card">
          <h2 className="sp-section-title">{t("supplierPayment.payments.fields.paymentProof")}</h2>
          <a
            href={payment.paymentProofFileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="sbx-btn sbx-btn--primary"
          >
            {t("supplierPayment.payments.viewProof")}
          </a>
        </section>
      ) : null}

      <section className="sp-panel sbx-card">
        <h2 className="sp-section-title">{t("supplierPayment.payments.allocationsTitle")}</h2>

        <div className="sp-allocation-summary sp-allocation-summary--detail">
          <div>
            <span className="sp-allocation-label">
              {t("supplierPayment.payments.fields.paymentAmount")}
            </span>
            <strong className="tabular-nums">
              {payment.currency}{" "}
              {payment.amount.toLocaleString(undefined, {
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
              {payment.currency}{" "}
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
              {payment.currency}{" "}
              {unallocatedTotal.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </strong>
          </div>
        </div>

        {activeAllocations.length === 0 ? (
          <div className="sp-empty-state sp-empty-state--compact">
            <p>{t("supplierPayment.payments.noAllocations")}</p>
          </div>
        ) : (
          <div className="sp-table-wrap">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>{t("supplierPayment.transactions.invoice.fields.invoiceNumber")}</th>
                  <th>{t("supplierPayment.payments.allocate.allocationAmount")}</th>
                  <th>{t("supplierPayment.transactions.invoice.fields.currency")}</th>
                </tr>
              </thead>
              <tbody>
                {activeAllocations.map((row) => {
                  const invoice = invoiceById.get(row.invoiceId);
                  return (
                    <tr key={row.id}>
                      <td>
                        {invoice ? (
                          <Link
                            to={`/supplier-payment/invoices/${row.invoiceId}`}
                            className="sp-table-link-inline"
                          >
                            {invoice.invoiceNumber}
                          </Link>
                        ) : (
                          row.invoiceId
                        )}
                      </td>
                      <td className="tabular-nums">
                        {row.amount.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td>{row.currency}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="sp-panel sbx-card">
        <h2 className="sp-section-title">{t("supplierPayment.remittance.sectionTitle")}</h2>

        {!remittanceAllowed ? (
          <p className="sp-hierarchy-note">{t("supplierPayment.remittance.noAllocations")}</p>
        ) : (
          <div className="sp-doc-capture-actions sp-doc-capture-actions--primary">
            <button
              type="button"
              className="sbx-btn sbx-btn--primary sp-doc-btn-large"
              disabled={remittanceBusy || !supplier}
              onClick={() => void handleGenerateRemittance(false)}
            >
              {remittanceBusy
                ? t("supplierPayment.remittance.generating")
                : t("supplierPayment.remittance.generateAction")}
            </button>
            {remittances.length > 0 ? (
              <button
                type="button"
                className="sbx-btn sbx-btn--secondary sp-doc-btn-large"
                disabled={remittanceBusy || !supplier}
                onClick={() => void handleGenerateRemittance(true)}
              >
                {t("supplierPayment.remittance.generateNewVersion")}
              </button>
            ) : null}
          </div>
        )}

        {remittanceLoading ? (
          <RouteFallback label={t("common.loading")} />
        ) : remittanceError ? (
          <p className="sp-form-error" role="alert">
            {remittanceError}
          </p>
        ) : remittances.length === 0 ? (
          <div className="sp-empty-state sp-empty-state--compact">
            <p>{t("supplierPayment.remittance.noneForPayment")}</p>
          </div>
        ) : (
          <div className="sp-table-wrap">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>{t("supplierPayment.remittance.columns.reference")}</th>
                  <th>{t("supplierPayment.remittance.columns.generatedAt")}</th>
                  <th>{t("supplierPayment.remittance.columns.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {remittances.map((row) => (
                  <tr key={row.id}>
                    <td>{row.referenceNumber}</td>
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
    </SupplierPaymentWorkspaceLayout>
  );
}
