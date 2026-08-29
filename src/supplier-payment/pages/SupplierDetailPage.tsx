import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import RouteFallback from "../../ui/components/RouteFallback";
import AddTransactionModal, {
  type AddTransactionChoice,
} from "../components/AddTransactionModal";
import AdjustmentFormModal from "../components/AdjustmentFormModal";
import InvoiceFormModal from "../components/InvoiceFormModal";
import RecordPaymentModal from "../components/RecordPaymentModal";
import SupplierBalanceSummary from "../components/SupplierBalanceSummary";
import SupplierFormModal from "../components/SupplierFormModal";
import SupplierPaymentWorkspaceLayout from "../components/SupplierPaymentWorkspaceLayout";
import SupplierTransactionTable from "../components/SupplierTransactionTable";
import { useSupplier } from "../hooks/useSupplier";
import { useSupplierTransactions } from "../hooks/useSupplierTransactions";
import { computeSupplierBalancesByCurrency } from "../services/balanceCalculator";
import {
  buildInvoiceDocumentStoragePath,
  buildAdjustmentDocumentStoragePath,
  buildPaymentProofStoragePath,
  uploadSupplierPaymentFile,
  uploadSupplierPaymentPdf,
} from "../services/documentUploadService";
import {
  createSupplierAdjustment,
  emptyAdjustmentFormValues,
  formValuesToAdjustmentWriteInput,
  updateSupplierAdjustmentDocument,
} from "../services/adjustmentService";
import {
  createSupplierInvoice,
  emptyInvoiceFormValues,
  formValuesToInvoiceWriteInput,
  updateSupplierInvoiceDocument,
} from "../services/invoiceService";
import {
  createPaymentWithAllocations,
  emptyPaymentFormValues,
  updateSupplierPaymentProof,
} from "../services/paymentService";
import { buildSupplierTransactionRows } from "../services/transactionMapper";
import {
  formValuesToWriteInput,
  supplierToFormValues,
  updateSupplier,
} from "../services/supplierService";
import type { SupplierPaymentFormValues } from "../types/payment";

function formatCreditDays(
  days: number | null,
  t: (key: string) => string
): string {
  if (days == null) return "—";
  return t("supplierPayment.suppliers.creditDaysValue").replace("{days}", String(days));
}

function parsePaymentAmount(raw: string): number {
  const normalized = raw.replace(/,/g, "").trim();
  const value = Number(normalized);
  return Number.isFinite(value) ? value : 0;
}

export default function SupplierDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { supplierId } = useParams<{ supplierId: string }>();
  const { supplier, loading, error } = useSupplier(supplierId);
  const {
    invoices,
    adjustments,
    payments,
    allocations,
    loading: txLoading,
    error: txError,
  } = useSupplierTransactions(supplierId);

  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [invoiceFormOpen, setInvoiceFormOpen] = useState(false);
  const [adjustmentFormOpen, setAdjustmentFormOpen] = useState(false);
  const [adjustmentType, setAdjustmentType] = useState<"credit_note" | "gift">("credit_note");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [invoicePdf, setInvoicePdf] = useState<File | null>(null);
  const [adjustmentPdf, setAdjustmentPdf] = useState<File | null>(null);
  const [paymentProof, setPaymentProof] = useState<File | null>(null);

  const balanceTotals = useMemo(() => {
    return computeSupplierBalancesByCurrency(
      invoices,
      adjustments,
      payments,
      allocations
    );
  }, [invoices, adjustments, payments, allocations]);

  const transactionRows = useMemo(
    () => buildSupplierTransactionRows(invoices, adjustments, payments, allocations),
    [invoices, adjustments, payments, allocations]
  );

  if (loading) {
    return (
      <SupplierPaymentWorkspaceLayout
        title={t("supplierPayment.pages.suppliers.title")}
        subtitle={t("common.loading")}
      >
        <RouteFallback label={t("common.loading")} />
      </SupplierPaymentWorkspaceLayout>
    );
  }

  if (error || !supplier) {
    return (
      <SupplierPaymentWorkspaceLayout
        title={t("supplierPayment.pages.suppliers.title")}
        subtitle={t("supplierPayment.suppliers.notFound")}
      >
        <section className="sp-panel sbx-card sp-empty-state">
          <p>{error ?? t("supplierPayment.suppliers.notFound")}</p>
          <Link to="/supplier-payment/suppliers" className="sbx-btn sbx-btn--secondary">
            {t("supplierPayment.suppliers.backToList")}
          </Link>
        </section>
      </SupplierPaymentWorkspaceLayout>
    );
  }

  const handleSupplierEdit = async (values: ReturnType<typeof supplierToFormValues>) => {
    setBusy(true);
    setFormError(null);
    try {
      await updateSupplier(supplier.id, formValuesToWriteInput(values));
      setEditOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t("supplierPayment.suppliers.saveFailed")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddChoice = (choice: AddTransactionChoice) => {
    setFormError(null);
    setInvoicePdf(null);
    setAdjustmentPdf(null);
    if (choice === "invoice") {
      setInvoiceFormOpen(true);
    } else {
      setAdjustmentType(choice);
      setAdjustmentFormOpen(true);
    }
  };

  const handleCreateInvoice = async (
    values: ReturnType<typeof emptyInvoiceFormValues>
  ) => {
    setBusy(true);
    setFormError(null);
    try {
      const input = formValuesToInvoiceWriteInput(supplier.id, supplier.name, values);
      const invoiceId = await createSupplierInvoice(input);

      if (invoicePdf) {
        const path = buildInvoiceDocumentStoragePath(supplier.id, invoiceId);
        const uploaded = await uploadSupplierPaymentPdf(path, invoicePdf);
        await updateSupplierInvoiceDocument(invoiceId, uploaded);
      }

      setInvoiceFormOpen(false);
      setInvoicePdf(null);
      navigate(`/supplier-payment/invoices/${invoiceId}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t("supplierPayment.transactions.saveFailed")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAdjustment = async (
    values: ReturnType<typeof emptyAdjustmentFormValues>
  ) => {
    setBusy(true);
    setFormError(null);
    try {
      const adjustmentId = await createSupplierAdjustment(
        formValuesToAdjustmentWriteInput(
          supplier.id,
          supplier.name,
          adjustmentType,
          values
        )
      );

      if (adjustmentPdf) {
        const path = buildAdjustmentDocumentStoragePath(supplier.id, adjustmentId);
        const uploaded = await uploadSupplierPaymentPdf(path, adjustmentPdf);
        await updateSupplierAdjustmentDocument(adjustmentId, uploaded);
      }

      setAdjustmentFormOpen(false);
      setAdjustmentPdf(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t("supplierPayment.transactions.saveFailed")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (
    values: SupplierPaymentFormValues,
    allocationAmounts: Record<string, number>
  ) => {
    setBusy(true);
    setFormError(null);
    setSuccessMessage(null);
    try {
      const amount = parsePaymentAmount(values.amount);
      const paymentId = await createPaymentWithAllocations(
        {
          supplierId: supplier.id,
          supplierName: supplier.name,
          paymentDate: values.paymentDate,
          amount,
          currency: values.currency,
          paidVia: values.paidVia,
          paymentReference: values.paymentReference || null,
          notes: values.notes || null,
        },
        Object.entries(allocationAmounts).map(([invoiceId, allocAmount]) => ({
          invoiceId,
          amount: allocAmount,
        }))
      );

      if (paymentProof) {
        const ext = paymentProof.name.includes(".")
          ? paymentProof.name.split(".").pop()!
          : paymentProof.type.startsWith("image/")
            ? "jpg"
            : "pdf";
        const path = buildPaymentProofStoragePath(supplier.id, paymentId, `proof.${ext}`);
        const uploaded = await uploadSupplierPaymentFile(
          path,
          paymentProof,
          paymentProof.type || "application/octet-stream"
        );
        await updateSupplierPaymentProof(paymentId, uploaded);
      }

      setPaymentOpen(false);
      setPaymentProof(null);
      setSuccessMessage(t("supplierPayment.payments.record.success"));
      navigate(`/supplier-payment/payments/${paymentId}`);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t("supplierPayment.payments.record.failed")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SupplierPaymentWorkspaceLayout
      title={supplier.name}
      subtitle={t("supplierPayment.suppliers.detailSubtitle")}
      toolbar={
        <div className="sp-detail-toolbar">
          <Link to="/supplier-payment/suppliers" className="sbx-btn sbx-btn--secondary">
            {t("supplierPayment.suppliers.backToList")}
          </Link>
          <button
            type="button"
            className="sbx-btn sbx-btn--primary"
            onClick={() => {
              setFormError(null);
              setPaymentOpen(true);
            }}
          >
            + {t("supplierPayment.payments.record.action")}
          </button>
          <button
            type="button"
            className="sbx-btn sbx-btn--secondary"
            onClick={() => setAddOpen(true)}
          >
            + {t("supplierPayment.transactions.add.title")}
          </button>
          <button
            type="button"
            className="sbx-btn sbx-btn--secondary"
            onClick={() => {
              setFormError(null);
              setEditOpen(true);
            }}
          >
            {t("supplierPayment.suppliers.editSupplier")}
          </button>
        </div>
      }
    >
      {successMessage ? (
        <p className="sp-success-message" role="status">
          {successMessage}
        </p>
      ) : null}

      <section className="sp-panel sbx-card">
        <div className="sp-detail-header">
          <div>
            <span
              className={`sp-status-badge${
                supplier.isActive ? " sp-status-badge--active" : ""
              }`}
            >
              {supplier.isActive
                ? t("supplierPayment.suppliers.statusActive")
                : t("supplierPayment.suppliers.statusInactive")}
            </span>
            {supplier.code ? <p className="sp-detail-code">{supplier.code}</p> : null}
          </div>
        </div>

        <dl className="sp-detail-grid">
          <div>
            <dt>{t("supplierPayment.suppliers.fields.country")}</dt>
            <dd>{supplier.country ?? "—"}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.suppliers.fields.defaultCurrency")}</dt>
            <dd>{supplier.defaultCurrency}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.suppliers.fields.defaultCreditDays")}</dt>
            <dd>{formatCreditDays(supplier.defaultCreditDays, t)}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.suppliers.fields.contactName")}</dt>
            <dd>{supplier.contactName ?? "—"}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.suppliers.fields.email")}</dt>
            <dd>{supplier.email ?? "—"}</dd>
          </div>
          <div>
            <dt>{t("supplierPayment.suppliers.fields.phone")}</dt>
            <dd>{supplier.phone ?? "—"}</dd>
          </div>
        </dl>
      </section>

      <section className="sp-panel">
        <h2 className="sp-section-title">
          {t("supplierPayment.transactions.summary.title")}
        </h2>
        {txLoading ? (
          <RouteFallback label={t("common.loading")} />
        ) : (
          <SupplierBalanceSummary balances={balanceTotals} />
        )}
      </section>

      <section className="sp-panel sbx-card">
        <h2 className="sp-section-title">{t("supplierPayment.transactions.listTitle")}</h2>
        {txError ? (
          <p className="sp-form-error" role="alert">
            {txError}
          </p>
        ) : txLoading ? (
          <RouteFallback label={t("common.loading")} />
        ) : (
          <SupplierTransactionTable
            rows={transactionRows}
            emptyMessage={t("supplierPayment.suppliers.invoicesEmpty")}
          />
        )}
      </section>

      <RecordPaymentModal
        open={paymentOpen}
        supplier={supplier}
        invoices={invoices}
        allocations={allocations}
        initialValues={emptyPaymentFormValues(supplier.defaultCurrency)}
        busy={busy}
        error={formError}
        proofFile={paymentProof}
        onProofChange={setPaymentProof}
        onClose={() => {
          if (!busy) {
            setPaymentOpen(false);
            setPaymentProof(null);
            setFormError(null);
          }
        }}
        onSubmit={handleRecordPayment}
      />

      <AddTransactionModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onChoose={handleAddChoice}
      />

      <InvoiceFormModal
        open={invoiceFormOpen}
        mode="create"
        initialValues={emptyInvoiceFormValues(
          supplier.defaultCurrency,
          supplier.defaultCreditDays
        )}
        busy={busy}
        error={formError}
        pdfFile={invoicePdf}
        onPdfChange={setInvoicePdf}
        onClose={() => {
          if (!busy) {
            setInvoiceFormOpen(false);
            setInvoicePdf(null);
          }
        }}
        onSubmit={handleCreateInvoice}
      />

      <AdjustmentFormModal
        open={adjustmentFormOpen}
        type={adjustmentType}
        mode="create"
        initialValues={emptyAdjustmentFormValues(supplier.defaultCurrency)}
        busy={busy}
        error={formError}
        pdfFile={adjustmentPdf}
        onPdfChange={setAdjustmentPdf}
        onClose={() => {
          if (!busy) {
            setAdjustmentFormOpen(false);
            setAdjustmentPdf(null);
          }
        }}
        onSubmit={handleCreateAdjustment}
      />

      <SupplierFormModal
        open={editOpen}
        mode="edit"
        initialValues={supplierToFormValues(supplier)}
        busy={busy}
        error={formError}
        onClose={() => {
          if (!busy) setEditOpen(false);
        }}
        onSubmit={handleSupplierEdit}
      />
    </SupplierPaymentWorkspaceLayout>
  );
}
