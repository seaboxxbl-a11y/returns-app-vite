import { useState } from "react";
import type { AuditFilters } from "../models/AuditTypes";
import CustomerTimeline from "./CustomerTimeline";
import DriverTimeline from "./DriverTimeline";
import InvoiceTimeline from "./InvoiceTimeline";
import PaymentTimeline from "./PaymentTimeline";
import UserTimeline from "./UserTimeline";

type Tab = "customer" | "invoice" | "payment" | "driver" | "user";

type Props = {
  filters?: AuditFilters;
};

export default function AuditTimelinePanel({ filters }: Props) {
  const [tab, setTab] = useState<Tab>("customer");
  const [subjectId, setSubjectId] = useState("C101");

  const defaults: Record<Tab, string> = {
    customer: "C101",
    invoice: "V300101",
    payment: "PAY-9001",
    driver: "DRV-JP",
    user: "finance@seaboxx.mu",
  };

  return (
    <div className="space-y-3">
      <div className="ax-audit-card flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(defaults) as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              className={tab === t ? "ax-audit-btn" : "ax-audit-btn-ghost"}
              onClick={() => {
                setTab(t);
                setSubjectId(defaults[t]);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="min-w-[200px] flex-1">
          <span className="ax-audit-label">Subject id</span>
          <input
            className="ax-audit-input"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
          />
        </div>
      </div>

      {tab === "customer" ? (
        <CustomerTimeline
          customerId={subjectId}
          customerLabel={subjectId === "C101" ? "Ocean Retail Ltd" : subjectId}
          filters={filters}
        />
      ) : null}
      {tab === "invoice" ? (
        <InvoiceTimeline invoiceId={subjectId} filters={filters} />
      ) : null}
      {tab === "payment" ? (
        <PaymentTimeline paymentId={subjectId} filters={filters} />
      ) : null}
      {tab === "driver" ? (
        <DriverTimeline
          driverId={subjectId}
          driverLabel={subjectId === "DRV-JP" ? "Jean Pierre" : subjectId}
          filters={filters}
        />
      ) : null}
      {tab === "user" ? <UserTimeline userId={subjectId} filters={filters} /> : null}
    </div>
  );
}
