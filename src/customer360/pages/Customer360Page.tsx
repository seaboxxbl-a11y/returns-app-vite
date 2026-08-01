/**
 * Universal Customer 360° page (Sprint A14).
 */

import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import AiSummaryPanel from "../components/AiSummaryPanel";
import AnalyticsSummaryPanel from "../components/AnalyticsSummaryPanel";
import Customer360Toolbar from "../components/Customer360Toolbar";
import CustomerNotificationsPanel from "../components/CustomerNotificationsPanel";
import CustomerPicker from "../components/CustomerPicker";
import CustomerProfileSection from "../components/CustomerProfileSection";
import CustomerTimelinePanel from "../components/CustomerTimelinePanel";
import DeliveryHistoryTable from "../components/DeliveryHistoryTable";
import DocumentsPanel from "../components/DocumentsPanel";
import FinancialSummaryCards from "../components/FinancialSummaryCards";
import InvoiceHistoryTable from "../components/InvoiceHistoryTable";
import PaymentHistoryTable from "../components/PaymentHistoryTable";
import ReturnsTable from "../components/ReturnsTable";
import "../components/customer360.css";
import { useCustomer360, useCustomer360List } from "../hooks/useCustomer360";

export default function Customer360Page() {
  const nav = useNavigate();
  const { customerId: routeId } = useParams();
  const [params, setParams] = useSearchParams();
  const list = useCustomer360List();
  const [selectedId, setSelectedId] = useState<string | null>(
    routeId || params.get("id")
  );
  const detail = useCustomer360(selectedId);

  useEffect(() => {
    if (routeId) setSelectedId(routeId);
  }, [routeId]);

  useEffect(() => {
    if (!selectedId && list.customers[0]) {
      setSelectedId(list.customers[0].customerId);
    }
  }, [list.customers, selectedId]);

  useEffect(() => {
    if (selectedId) {
      setParams({ id: selectedId }, { replace: true });
    }
  }, [selectedId, setParams]);

  const selectCustomer = (id: string) => {
    setSelectedId(id);
    nav(`/customer-360/${id}`, { replace: true });
  };

  return (
    <div className="c360-shell">
      <div className="c360-inner">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400/80">
              Seaboxx Platform
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-50">
              Customer 360°
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Read-only aggregation across financials, deliveries, returns, analytics, audit & notifications.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="c360-btn-ghost" onClick={() => nav("/audit")}>
              Audit
            </button>
            <button
              type="button"
              className="c360-btn-ghost"
              onClick={() => nav("/notifications")}
            >
              Notifications
            </button>
            <button
              type="button"
              className="c360-btn-ghost"
              onClick={() => nav("/analytics/insights")}
            >
              Insights
            </button>
            {detail.bundle ? <Customer360Toolbar bundle={detail.bundle} /> : null}
          </div>
        </header>

        <div className="c360-layout">
          <aside>
            {list.loading ? (
              <div className="c360-card text-sm text-slate-400">Loading customers…</div>
            ) : (
              <CustomerPicker
                customers={list.customers}
                selectedId={selectedId}
                onSelect={selectCustomer}
              />
            )}
          </aside>

          <div className="space-y-4">
            {detail.loading ? (
              <div className="c360-card text-sm text-slate-400">Loading Customer 360…</div>
            ) : null}
            {detail.error ? (
              <div className="c360-card border border-rose-500/30 text-sm text-rose-200">
                {detail.error}
              </div>
            ) : null}

            {detail.bundle ? (
              <>
                <CustomerProfileSection profile={detail.bundle.profile} />
                <FinancialSummaryCards financial={detail.bundle.financial} />
                <div className="grid gap-4 xl:grid-cols-2">
                  <AiSummaryPanel aiSummary={detail.bundle.aiSummary} />
                  <AnalyticsSummaryPanel analytics={detail.bundle.analytics} />
                </div>
                <InvoiceHistoryTable invoices={detail.bundle.invoices} />
                <div className="grid gap-4 xl:grid-cols-2">
                  <PaymentHistoryTable payments={detail.bundle.payments} />
                  <DeliveryHistoryTable deliveries={detail.bundle.deliveries} />
                </div>
                <ReturnsTable returns={detail.bundle.returns} />
                <div className="grid gap-4 xl:grid-cols-2">
                  <DocumentsPanel documents={detail.bundle.documents} />
                  <CustomerNotificationsPanel
                    notifications={detail.bundle.notifications}
                  />
                </div>
                <CustomerTimelinePanel timeline={detail.bundle.timeline} />
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
