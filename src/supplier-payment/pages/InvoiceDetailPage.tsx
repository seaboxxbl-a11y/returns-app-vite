import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import RouteFallback from "../../ui/components/RouteFallback";
import DocumentCapturePanel from "../components/DocumentCapturePanel";
import InvoiceFormModal from "../components/InvoiceFormModal";
import SupplierPaymentWorkspaceLayout from "../components/SupplierPaymentWorkspaceLayout";
import UrgencyEditor from "../components/UrgencyEditor";
import { computeDueDateHint } from "../services/dueDateHint";
import { useInvoice } from "../hooks/useInvoice";
import { useInvoicePaymentHistory } from "../hooks/useInvoicePaymentHistory";
import { formatDisplayDate } from "../services/dueDateCalculator";
import {
  buildInvoiceDocumentStoragePath,
  uploadSupplierPaymentPdf,
} from "../services/documentUploadService";
import {
  computeInvoicePaymentSummary,
  invoicePaymentStatusLabelKey,
} from "../services/invoicePaymentStatus";
import {
  formValuesToInvoiceWriteInput,
  invoiceToFormValues,
  updateSupplierInvoice,
  updateSupplierInvoiceDocument,
  updateSupplierInvoiceUrgency,
} from "../services/invoiceService";

export default function InvoiceDetailPage() {
  const { t } = useTranslation();
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const { invoice, loading, error } = useInvoice(invoiceId);
  const {
    allocations,
    history,
    loading: paymentLoading,
    error: paymentError,
  } = useInvoicePaymentHistory(invoiceId);
  const [editOpen, setEditOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [urgencyError, setUrgencyError] = useState<string | null>(null);

  const paymentSummary = useMemo(() => {
    if (!invoice) return null;
    return computeInvoicePaymentSummary(invoice.id, invoice.amount, allocations);
  }, [invoice, allocations]);

  if (loading) {
    return (
      <SupplierPaymentWorkspaceLayout
        title={t("supplierPayment.pages.invoices.title")}
        subtitle={t("common.loading")}
      >
        <RouteFallback label={t("common.loading")} />
      </SupplierPaymentWorkspaceLayout>
    );
  }

  if (error || !invoice) {
    return (
      <SupplierPaymentWorkspaceLayout
        title={t("supplierPayment.pages.invoices.title")}
        subtitle={t("supplierPayment.transactions.invoice.notFound")}
      >
        <section className="sp-panel sbx-card sp-empty-state">
          <p>{error ?? t("supplierPayment.transactions.invoice.notFound")}</p>
          <Link to="/supplier-payment/invoices" className="sbx-btn sbx-btn--secondary">
            {t("supplierPayment.transactions.invoice.backToList")}
          </Link>
        </section>
      </SupplierPaymentWorkspaceLayout>
    );
  }

  const handleEdit = async (values: ReturnType<typeof invoiceToFormValues>) => {
    setBusy(true);
    setFormError(null);
    try {
      await updateSupplierInvoice(
        invoice.id,
        formValuesToInvoiceWriteInput(invoice.supplierId, invoice.supplierName, values)
      );
      setEditOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t("supplierPayment.transactions.saveFailed")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReplacePdf = async (file: File | null) => {
    if (!file || !invoice) return;
    setBusy(true);
    setUploadError(null);
    try {
      const path = buildInvoiceDocumentStoragePath(invoice.supplierId, invoice.id);
      const uploaded = await uploadSupplierPaymentPdf(path, file);
      await updateSupplierInvoiceDocument(invoice.id, uploaded);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : t("supplierPayment.transactions.invoice.pdfFailed")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SupplierPaymentWorkspaceLayout
      title={invoice.invoiceNumber}
      subtitle={invoice.supplierName}
      toolbar={
        <div className="sp-detail-toolbar">
          <Link
            to={`/supplier-payment/suppliers/${invoice.supplierId}`}
            className="sbx-btn sbx-btn--secondary"
          >
            {t("supplierPayment.transactions.invoice.backToSupplier")}
          </Link>
          <button
            type="button"
            className="sbx-btn sbx-btn--primary"
            onClick={() => {
              setFormError(null);
              setEditOpen(true);
            }}
          >
            {t("supplierPayment.transactions.invoice.edit")}
          </button>
        </div>
      }
    >
      <section className="sp-panel sbx-card">
        <dl className="sp-detail-grid">
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.supplier")}</dt>
            <dd>
              <Link
                to={`/supplier-payment/suppliers/${invoice.supplierId}`}
                className="sp-table-link-inline"
              >
                {invoice.supplierName}
              </Link>
            </dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.invoiceNumber")}</dt>
            <dd>{invoice.invoiceNumber}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.purchaseOrderNumber")}</dt>
            <dd>{invoice.purchaseOrderNumber ?? "—"}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.invoiceDate")}</dt>
            <dd>{formatDisplayDate(invoice.invoiceDate)}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.payments.invoiceDetail.originalAmount")}</dt>
            <dd className="tabular-nums">
              {invoice.currency}{" "}
              {invoice.amount.toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </dd>
          </div>
          <div>
            <dt>{t("supplierPayment.payments.invoiceDetail.totalPaid")}</dt>
            <dd className="tabular-nums">
              {invoice.currency}{" "}
              {(paymentSummary?.totalPaid ?? 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </dd>
          </div>
          <div>
            <dt>{t("supplierPayment.payments.allocate.remaining")}</dt>
            <dd className="tabular-nums">
              {invoice.currency}{" "}
              {(paymentSummary?.remaining ?? invoice.amount).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.creditDays")}</dt>
            <dd>{invoice.creditDays ?? "—"}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.calculationStartDate")}</dt>
            <dd>{formatDisplayDate(invoice.calculationStartDate)}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.calculatedDueDate")}</dt>
            <dd>{formatDisplayDate(invoice.calculatedDueDate)}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.finalDueDate")}</dt>
            <dd>
              {formatDisplayDate(invoice.dueDate)}
              {(() => {
                const hint = computeDueDateHint(invoice.dueDate);
                if (!hint) return null;
                return (
                  <span className="sp-due-hint sp-due-hint--block">
                    {hint.kind === "dueToday"
                      ? t("supplierPayment.transactions.dueHint.dueToday")
                      : hint.kind === "dueInDays"
                        ? t("supplierPayment.transactions.dueHint.dueInDays", {
                            days: hint.days,
                          })
                        : t("supplierPayment.transactions.dueHint.overdueDays", {
                            days: hint.days,
                          })}
                  </span>
                );
              })()}
            </dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.invoice.fields.urgency")}</dt>
            <dd>
              <UrgencyEditor
                value={invoice.urgency}
                disabled={busy}
                onChange={async (level) => {
                  setBusy(true);
                  setUrgencyError(null);
                  try {
                    await updateSupplierInvoiceUrgency(invoice.id, level);
                  } catch (err) {
                    setUrgencyError(
                      err instanceof Error
                        ? err.message
                        : t("supplierPayment.transactions.saveFailed")
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              />
              {urgencyError ? (
                <p className="sp-form-error" role="alert">
                  {urgencyError}
                </p>
              ) : null}
              <p className="sp-field-hint">{t("supplierPayment.transactions.urgency.manualHint")}</p>
            </dd>
          </div>
          <div>
            <dt>{t("supplierPayment.transactions.statusKinds.paymentStatus")}</dt>
            <dd>
              {paymentSummary
                ? t(invoicePaymentStatusLabelKey(paymentSummary.status))
                : t("supplierPayment.payments.invoiceStatus.notPaid")}
            </dd>
          </div>
          {invoice.notes ? (
            <div className="sp-detail-notes">
              <dt>{t("supplierPayment.transactions.invoice.fields.notes")}</dt>
              <dd>{invoice.notes}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className="sp-panel sbx-card">
        <h2 className="sp-section-title">
          {t("supplierPayment.transactions.invoice.documentTitle")}
        </h2>
        {invoice.documentFileUrl ? (
          <div className="sp-doc-actions sp-doc-actions--stacked">
            <a
              href={invoice.documentFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sbx-btn sbx-btn--primary"
            >
              {t("supplierPayment.transactions.invoice.viewPdf")}
            </a>
          </div>
        ) : (
          <div className="sp-empty-state sp-empty-state--compact">
            <p>{t("supplierPayment.transactions.invoice.noPdf")}</p>
          </div>
        )}
        <div className="sp-doc-replace-wrap">
          <p className="sp-doc-replace-label">
            {invoice.documentFileUrl
              ? t("supplierPayment.documents.replaceDocument")
              : t("supplierPayment.documents.attachDocument")}
          </p>
          <DocumentCapturePanel
            context="invoice"
            value={null}
            onChange={(file) => {
              if (file) void handleReplacePdf(file);
            }}
            disabled={busy}
            optional
          />
        </div>
        {uploadError ? (
          <p className="sp-form-error" role="alert">
            {uploadError}
          </p>
        ) : null}
      </section>

      <section className="sp-panel sbx-card">
        <h2 className="sp-section-title">
          {t("supplierPayment.transactions.invoice.paymentsTitle")}
        </h2>
        {paymentLoading ? (
          <RouteFallback label={t("common.loading")} />
        ) : paymentError ? (
          <p className="sp-form-error" role="alert">
            {paymentError}
          </p>
        ) : history.length === 0 ? (
          <div className="sp-empty-state sp-empty-state--compact">
            <p>{t("supplierPayment.payments.invoiceDetail.noPayments")}</p>
          </div>
        ) : (
          <div className="sp-table-wrap">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>{t("supplierPayment.payments.fields.paymentDate")}</th>
                  <th>{t("supplierPayment.payments.fields.amount")}</th>
                  <th>{t("supplierPayment.payments.fields.paidVia")}</th>
                  <th>{t("supplierPayment.payments.fields.paymentReference")}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.allocationId}>
                    <td>{formatDisplayDate(row.paymentDate)}</td>
                    <td className="tabular-nums">
                      {row.currency}{" "}
                      {row.amount.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td>{row.paidVia}</td>
                    <td>
                      <Link
                        to={`/supplier-payment/payments/${row.paymentId}`}
                        className="sp-table-link-inline"
                      >
                        {row.paymentReference ?? "—"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <InvoiceFormModal
        open={editOpen}
        mode="edit"
        initialValues={invoiceToFormValues(invoice)}
        busy={busy}
        error={formError}
        onClose={() => {
          if (!busy) setEditOpen(false);
        }}
        onSubmit={handleEdit}
      />
    </SupplierPaymentWorkspaceLayout>
  );
}
