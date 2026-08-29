import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import RouteFallback from "../../ui/components/RouteFallback";
import SupplierFormModal, {
  supplierFormEmptyValues,
} from "../components/SupplierFormModal";
import SupplierPaymentWorkspaceLayout from "../components/SupplierPaymentWorkspaceLayout";
import { useSuppliers } from "../hooks/useSuppliers";
import {
  createSupplier,
  formValuesToWriteInput,
  supplierToFormValues,
  updateSupplier,
} from "../services/supplierService";
import type { Supplier } from "../types/supplier";

type StatusFilter = "all" | "active" | "inactive";

function formatCreditDays(supplier: Supplier, t: (key: string) => string): string {
  if (supplier.defaultCreditDays == null) return "—";
  return t("supplierPayment.suppliers.creditDaysValue").replace(
    "{days}",
    String(supplier.defaultCreditDays)
  );
}

export default function SuppliersPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { suppliers, loading, error } = useSuppliers();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((supplier) => {
      if (statusFilter === "active" && !supplier.isActive) return false;
      if (statusFilter === "inactive" && supplier.isActive) return false;
      if (!q) return true;
      const haystack = [
        supplier.name,
        supplier.code ?? "",
        supplier.country ?? "",
        supplier.email ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [suppliers, search, statusFilter]);

  const openCreate = () => {
    setModalMode("create");
    setEditingSupplier(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (supplier: Supplier) => {
    setModalMode("edit");
    setEditingSupplier(supplier);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (
    values: typeof supplierFormEmptyValues & { isActive: boolean }
  ) => {
    setBusy(true);
    setFormError(null);
    try {
      const input = formValuesToWriteInput(values);
      if (modalMode === "create") {
        const id = await createSupplier(input);
        setModalOpen(false);
        navigate(`/supplier-payment/suppliers/${id}`);
      } else if (editingSupplier) {
        await updateSupplier(editingSupplier.id, input);
        setModalOpen(false);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : t("supplierPayment.suppliers.saveFailed")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SupplierPaymentWorkspaceLayout
      title={t("supplierPayment.pages.suppliers.title")}
      subtitle={t("supplierPayment.pages.suppliers.subtitle")}
      toolbar={
        <button type="button" className="sbx-btn sbx-btn--primary" onClick={openCreate}>
          + {t("supplierPayment.suppliers.addSupplier")}
        </button>
      }
    >
      <section className="sp-panel sbx-card">
        <div className="sp-toolbar">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("supplierPayment.suppliers.searchPlaceholder")}
            className="sp-field-input sp-search-input"
            aria-label={t("supplierPayment.suppliers.searchPlaceholder")}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="sp-field-input sp-filter-select"
            aria-label={t("supplierPayment.suppliers.statusFilter")}
          >
            <option value="active">{t("supplierPayment.suppliers.filterActive")}</option>
            <option value="inactive">{t("supplierPayment.suppliers.filterInactive")}</option>
            <option value="all">{t("supplierPayment.suppliers.filterAll")}</option>
          </select>
        </div>

        {loading ? (
          <RouteFallback label={t("common.loading")} />
        ) : error ? (
          <p className="sp-form-error" role="alert">
            {error}
          </p>
        ) : filtered.length === 0 ? (
          <div className="sp-empty-state">
            <p>{t("supplierPayment.suppliers.emptyList")}</p>
            <button type="button" className="sbx-btn sbx-btn--primary" onClick={openCreate}>
              + {t("supplierPayment.suppliers.addSupplier")}
            </button>
          </div>
        ) : (
          <div className="sp-table-wrap">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>{t("supplierPayment.suppliers.columns.supplier")}</th>
                  <th>{t("supplierPayment.suppliers.columns.country")}</th>
                  <th>{t("supplierPayment.suppliers.columns.currency")}</th>
                  <th>{t("supplierPayment.suppliers.columns.creditTerms")}</th>
                  <th>{t("supplierPayment.suppliers.columns.status")}</th>
                  <th>{t("supplierPayment.suppliers.columns.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((supplier) => (
                  <tr key={supplier.id}>
                    <td>
                      <Link
                        to={`/supplier-payment/suppliers/${supplier.id}`}
                        className="sp-table-link"
                      >
                        <span className="sp-table-primary">{supplier.name}</span>
                        {supplier.code ? (
                          <span className="sp-table-secondary">{supplier.code}</span>
                        ) : null}
                      </Link>
                    </td>
                    <td>{supplier.country ?? "—"}</td>
                    <td>{supplier.defaultCurrency}</td>
                    <td>{formatCreditDays(supplier, t)}</td>
                    <td>
                      <span
                        className={`sp-status-badge${
                          supplier.isActive ? " sp-status-badge--active" : ""
                        }`}
                      >
                        {supplier.isActive
                          ? t("supplierPayment.suppliers.statusActive")
                          : t("supplierPayment.suppliers.statusInactive")}
                      </span>
                    </td>
                    <td>
                      <div className="sp-row-actions">
                        <Link
                          to={`/supplier-payment/suppliers/${supplier.id}`}
                          className="sbx-btn sbx-btn--secondary sp-btn-compact"
                        >
                          {t("supplierPayment.suppliers.open")}
                        </Link>
                        <button
                          type="button"
                          className="sbx-btn sbx-btn--secondary sp-btn-compact"
                          onClick={() => openEdit(supplier)}
                        >
                          {t("supplierPayment.suppliers.editShort")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <SupplierFormModal
        key={editingSupplier?.id ?? "create"}
        open={modalOpen}
        mode={modalMode}
        initialValues={
          editingSupplier ? supplierToFormValues(editingSupplier) : supplierFormEmptyValues
        }
        busy={busy}
        error={formError}
        onClose={() => {
          if (!busy) setModalOpen(false);
        }}
        onSubmit={handleSubmit}
      />
    </SupplierPaymentWorkspaceLayout>
  );
}
