import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n/LanguageProvider";
import RouteFallback from "../../ui/components/RouteFallback";
import SupplierPaymentWorkspaceLayout from "../components/SupplierPaymentWorkspaceLayout";
import { useAllPayments } from "../hooks/useAllPayments";
import { formatDisplayDate } from "../services/dueDateCalculator";
import { PAID_VIA_OPTIONS } from "../types/payment";
import { roundMoney } from "../services/invoicePaymentStatus";

type AllocationFilter = "all" | "allocated" | "unallocated";

function matchesSearch(
  row: {
    supplierName: string;
    paymentReference: string | null;
  },
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    row.supplierName.toLowerCase().includes(q) ||
    (row.paymentReference ?? "").toLowerCase().includes(q)
  );
}

export default function PaymentsPage() {
  const { t } = useTranslation();
  const { payments, loading, error } = useAllPayments();

  const [search, setSearch] = useState("");
  const [currency, setCurrency] = useState("all");
  const [paidVia, setPaidVia] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [allocationFilter, setAllocationFilter] = useState<AllocationFilter>("all");

  const currencies = useMemo(
    () => Array.from(new Set(payments.map((row) => row.currency))).sort(),
    [payments]
  );

  const filtered = useMemo(() => {
    return payments.filter((row) => {
      if (!matchesSearch(row, search)) return false;
      if (currency !== "all" && row.currency !== currency) return false;
      if (paidVia !== "all" && row.paidVia !== paidVia) return false;
      if (dateFrom && row.paymentDate < dateFrom) return false;
      if (dateTo && row.paymentDate > dateTo) return false;

      const unallocated = roundMoney(Math.max(0, row.amount - row.allocatedAmount));
      if (allocationFilter === "allocated" && unallocated > 0.009) return false;
      if (allocationFilter === "unallocated" && unallocated <= 0.009) return false;

      return true;
    });
  }, [payments, search, currency, paidVia, dateFrom, dateTo, allocationFilter]);

  return (
    <SupplierPaymentWorkspaceLayout
      title={t("supplierPayment.pages.payments.title")}
      subtitle={t("supplierPayment.pages.payments.subtitle")}
    >
      <section className="sp-panel sbx-card">
        <div className="sp-toolbar sp-toolbar--stacked">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("supplierPayment.payments.global.searchPlaceholder")}
            className="sp-field-input sp-search-input"
          />
          <div className="sp-toolbar-filters">
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="sp-field-input sp-filter-select"
            >
              <option value="all">
                {t("supplierPayment.transactions.globalInvoices.allCurrencies")}
              </option>
              {currencies.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={paidVia}
              onChange={(e) => setPaidVia(e.target.value)}
              className="sp-field-input sp-filter-select"
            >
              <option value="all">{t("supplierPayment.payments.global.allPaidVia")}</option>
              {PAID_VIA_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <select
              value={allocationFilter}
              onChange={(e) => setAllocationFilter(e.target.value as AllocationFilter)}
              className="sp-field-input sp-filter-select"
            >
              <option value="all">{t("supplierPayment.payments.global.allAllocation")}</option>
              <option value="allocated">
                {t("supplierPayment.payments.global.fullyAllocated")}
              </option>
              <option value="unallocated">
                {t("supplierPayment.payments.global.hasUnallocated")}
              </option>
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="sp-field-input sp-filter-select"
              aria-label={t("supplierPayment.payments.global.dateFrom")}
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="sp-field-input sp-filter-select"
              aria-label={t("supplierPayment.payments.global.dateTo")}
            />
          </div>
        </div>

        {loading ? (
          <RouteFallback label={t("common.loading")} />
        ) : error ? (
          <p className="sp-form-error" role="alert">
            {error}
          </p>
        ) : filtered.length === 0 ? (
          <div className="sp-empty-state">
            <p>{t("supplierPayment.payments.global.empty")}</p>
          </div>
        ) : (
          <div className="sp-table-wrap">
            <table className="sp-table">
              <thead>
                <tr>
                  <th>{t("supplierPayment.payments.fields.paymentDate")}</th>
                  <th>{t("supplierPayment.transactions.globalInvoices.columns.supplier")}</th>
                  <th>{t("supplierPayment.payments.fields.paymentReference")}</th>
                  <th>{t("supplierPayment.payments.fields.amount")}</th>
                  <th>{t("supplierPayment.payments.fields.paidVia")}</th>
                  <th>{t("supplierPayment.payments.fields.allocated")}</th>
                  <th>{t("supplierPayment.payments.fields.unallocated")}</th>
                  <th>{t("supplierPayment.transactions.statusKinds.recordStatus")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => {
                  const unallocated = roundMoney(
                    Math.max(0, row.amount - row.allocatedAmount)
                  );
                  return (
                    <tr
                      key={row.id}
                      className={row.status === "void" ? "sp-row-inactive" : ""}
                    >
                      <td>{formatDisplayDate(row.paymentDate)}</td>
                      <td>
                        <Link
                          to={`/supplier-payment/suppliers/${row.supplierId}`}
                          className="sp-table-link-inline"
                        >
                          {row.supplierName}
                        </Link>
                      </td>
                      <td>
                        <Link
                          to={`/supplier-payment/payments/${row.id}`}
                          className="sp-table-link-inline"
                        >
                          {row.paymentReference ?? "—"}
                        </Link>
                      </td>
                      <td className="tabular-nums">
                        {row.currency}{" "}
                        {row.amount.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td>{row.paidVia}</td>
                      <td className="tabular-nums">
                        {row.currency}{" "}
                        {row.allocatedAmount.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="tabular-nums">
                        {row.currency}{" "}
                        {unallocated.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td>
                        {row.status === "void"
                          ? t("supplierPayment.payments.status.void")
                          : t("supplierPayment.payments.status.recorded")}
                      </td>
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
