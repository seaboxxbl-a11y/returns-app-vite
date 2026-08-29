import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import RouteFallback from "../../ui/components/RouteFallback";
import SupplierPaymentWorkspaceLayout from "../components/SupplierPaymentWorkspaceLayout";
import UrgencyBadge from "../components/UrgencyBadge";
import { useAllInvoices } from "../hooks/useAllInvoices";
import { useAllAllocations } from "../hooks/useAllAllocations";
import { formatDisplayDate } from "../services/dueDateCalculator";
import {
  computeInvoicePaymentSummary,
  invoicePaymentStatusLabelKey,
} from "../services/invoicePaymentStatus";
import type { InvoiceUrgency, SupplierInvoice } from "../types/invoice";

type UrgencyFilter = "all" | InvoiceUrgency;
type ActiveFilter = "all" | "active" | "inactive";
type SortKey = "dueDate" | "invoiceDate";

function matchesSearch(invoice: SupplierInvoice, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    invoice.invoiceNumber.toLowerCase().includes(q) ||
    invoice.supplierName.toLowerCase().includes(q) ||
    (invoice.purchaseOrderNumber ?? "").toLowerCase().includes(q)
  );
}

export default function InvoicesPage() {
  const { t } = useTranslation();
  const { invoices, loading, error } = useAllInvoices();
  const { allocations, loading: allocLoading } = useAllAllocations();

  const [search, setSearch] = useState("");
  const [currency, setCurrency] = useState<string>("all");
  const [urgency, setUrgency] = useState<UrgencyFilter>("all");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("active");
  const [dueBefore, setDueBefore] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("dueDate");

  const currencies = useMemo(() => {
    return Array.from(new Set(invoices.map((row) => row.currency))).sort();
  }, [invoices]);

  const filtered = useMemo(() => {
    let rows = invoices.filter((row) => matchesSearch(row, search));

    if (currency !== "all") {
      rows = rows.filter((row) => row.currency === currency);
    }
    if (urgency !== "all") {
      rows = rows.filter((row) => row.urgency === urgency);
    }
    if (activeFilter === "active") {
      rows = rows.filter((row) => row.isActive);
    } else if (activeFilter === "inactive") {
      rows = rows.filter((row) => !row.isActive);
    }
    if (dueBefore) {
      rows = rows.filter((row) => row.dueDate && row.dueDate <= dueBefore);
    }

    rows = [...rows].sort((a, b) => {
      const aKey = sortBy === "dueDate" ? a.dueDate ?? "" : a.invoiceDate;
      const bKey = sortBy === "dueDate" ? b.dueDate ?? "" : b.invoiceDate;
      return aKey.localeCompare(bKey);
    });

    return rows;
  }, [invoices, search, currency, urgency, activeFilter, dueBefore, sortBy]);

  return (
    <SupplierPaymentWorkspaceLayout
      title={t("supplierPayment.pages.invoices.title")}
      subtitle={t("supplierPayment.pages.invoices.subtitle")}
    >
      <section className="sp-panel sbx-card">
        <div className="sp-toolbar sp-toolbar--stacked">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("supplierPayment.transactions.globalInvoices.searchPlaceholder")}
            className="sp-field-input sp-search-input"
          />
          <div className="sp-toolbar-filters">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="sp-field-input sp-filter-select"
            >
              <option value="all">{t("supplierPayment.transactions.globalInvoices.allCurrencies")}</option>
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as UrgencyFilter)}
              className="sp-field-input sp-filter-select"
            >
              <option value="all">{t("supplierPayment.transactions.globalInvoices.allUrgency")}</option>
              {[1, 2, 3, 4, 5].map((level) => (
                <option key={level} value={level}>
                  {t(
                    `supplierPayment.transactions.urgency.${
                      ["normal", "low", "medium", "high", "critical"][level - 1]
                    }`
                  )}
                </option>
              ))}
            </select>
            <select
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value as ActiveFilter)}
              className="sp-field-input sp-filter-select"
            >
              <option value="active">{t("supplierPayment.suppliers.filterActive")}</option>
              <option value="inactive">{t("supplierPayment.suppliers.filterInactive")}</option>
              <option value="all">{t("supplierPayment.suppliers.filterAll")}</option>
            </select>
            <input
              type="date"
              value={dueBefore}
              onChange={(e) => setDueBefore(e.target.value)}
              className="sp-field-input sp-filter-select"
              aria-label={t("supplierPayment.transactions.globalInvoices.dueBefore")}
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="sp-field-input sp-filter-select"
            >
              <option value="dueDate">
                {t("supplierPayment.transactions.globalInvoices.sortDueDate")}
              </option>
              <option value="invoiceDate">
                {t("supplierPayment.transactions.globalInvoices.sortInvoiceDate")}
              </option>
            </select>
          </div>
        </div>

        {loading || allocLoading ? (
          <RouteFallback label={t("common.loading")} />
        ) : error ? (
          <p className="sp-form-error" role="alert">
            {error}
          </p>
        ) : filtered.length === 0 ? (
          <div className="sp-empty-state">
            <p>{t("supplierPayment.transactions.globalInvoices.empty")}</p>
          </div>
        ) : (
          <div className="sp-table-wrap">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>{t("supplierPayment.transactions.globalInvoices.columns.supplier")}</th>
                  <th>{t("supplierPayment.transactions.invoice.fields.invoiceNumber")}</th>
                  <th>{t("supplierPayment.transactions.invoice.fields.invoiceDate")}</th>
                  <th>{t("supplierPayment.transactions.invoice.fields.amount")}</th>
                  <th>{t("supplierPayment.transactions.invoice.fields.finalDueDate")}</th>
                  <th>{t("supplierPayment.transactions.invoice.fields.urgency")}</th>
                  <th>{t("supplierPayment.transactions.columns.status")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((invoice) => {
                  const summary = computeInvoicePaymentSummary(
                    invoice.id,
                    invoice.amount,
                    allocations
                  );
                  return (
                  <tr key={invoice.id} className={invoice.isActive ? "" : "sp-row-inactive"}>
                    <td>
                      <Link
                        to={`/supplier-payment/suppliers/${invoice.supplierId}`}
                        className="sp-table-link-inline"
                      >
                        {invoice.supplierName}
                      </Link>
                    </td>
                    <td>
                      <Link
                        to={`/supplier-payment/invoices/${invoice.id}`}
                        className="sp-table-link-inline"
                      >
                        {invoice.invoiceNumber}
                      </Link>
                    </td>
                    <td>{formatDisplayDate(invoice.invoiceDate)}</td>
                    <td className="tabular-nums">
                      {invoice.currency}{" "}
                      {invoice.amount.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td>{formatDisplayDate(invoice.dueDate)}</td>
                    <td>
                      <UrgencyBadge level={invoice.urgency} />
                    </td>
                    <td>{t(invoicePaymentStatusLabelKey(summary.status))}</td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </SupplierPaymentWorkspaceLayout>
  );
}
