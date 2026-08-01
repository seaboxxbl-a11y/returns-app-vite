/**
 * Payment Promises panel (Sprint 11).
 */

import { useState } from "react";
import type { usePaymentPromises } from "../../hooks/usePaymentPromises";
import type { PaymentPromise } from "../../types/paymentPromises";
import AddPromiseDialog from "./AddPromiseDialog";

type PromiseApi = ReturnType<typeof usePaymentPromises>;

type PaymentPromisesPanelProps = {
  customerCode: string;
  customerName: string;
  invoiceOptions: string[];
  /** Shared hook instance from Customer Profile (single Firestore load). */
  api: PromiseApi;
};

function formatMoney(n: number): string {
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusClass(status: string): string {
  if (status === "Broken") return "bg-red-100 text-red-800";
  if (status === "Fulfilled") return "bg-green-100 text-green-800";
  if (status === "Cancelled") return "bg-gray-200 text-gray-700";
  return "bg-blue-100 text-blue-800";
}

function PromiseCard({
  promise,
  displayStatus,
  onFulfill,
  onCancel,
  onDelete,
  busy,
}: {
  promise: PaymentPromise;
  displayStatus: string;
  onFulfill: () => void;
  onCancel: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  const showActions = promise.status === "Active";
  return (
    <article className="rounded-lg border border-gray-100 bg-gray-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-gray-900">
            {formatDate(promise.promiseDate)} ·{" "}
            {formatMoney(promise.promiseAmount)}
          </p>
          <span
            className={`mt-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(displayStatus)}`}
          >
            {displayStatus}
            {displayStatus === "Broken" && promise.status === "Active" ? (
              <span className="ml-1 opacity-70">(live)</span>
            ) : null}
          </span>
        </div>
        {showActions && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onFulfill}
              className="rounded bg-green-50 px-2 py-1 text-xs font-medium text-green-800 hover:bg-green-100 disabled:opacity-60"
            >
              Fulfill
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="rounded bg-white px-2 py-1 text-xs font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onDelete}
              className="rounded bg-white px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-red-100 hover:bg-red-50 disabled:opacity-60"
            >
              Delete
            </button>
          </div>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-gray-500">Invoices</dt>
          <dd className="text-gray-800">
            {promise.invoiceNumbers.length
              ? promise.invoiceNumbers.join(", ")
              : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">Contact Person</dt>
          <dd className="text-gray-800">{promise.contactPerson || "—"}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs text-gray-500">Notes</dt>
          <dd className="whitespace-pre-wrap text-gray-800">
            {promise.notes || "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">Created By</dt>
          <dd className="text-gray-800">{promise.createdBy || "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">Created At</dt>
          <dd className="text-gray-800">{formatDateTime(promise.createdAt)}</dd>
        </div>
      </dl>
    </article>
  );
}

function Section({
  title,
  emptyLabel,
  list,
  api,
}: {
  title: string;
  emptyLabel: string;
  list: PaymentPromise[];
  api: PromiseApi;
}) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
      {list.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-200 p-4 text-center text-sm text-gray-500">
          No {emptyLabel}.
        </p>
      ) : (
        list.map((p) => (
          <PromiseCard
            key={p.id}
            promise={p}
            displayStatus={api.displayStatus(p)}
            busy={api.saving}
            onFulfill={() => void api.fulfill(p.id)}
            onCancel={() => {
              if (window.confirm("Cancel this promise?")) {
                void api.cancel(p.id);
              }
            }}
            onDelete={() => {
              if (
                window.confirm(
                  "Soft-delete this promise? It will be hidden from the list."
                )
              ) {
                void api.remove(p.id);
              }
            }}
          />
        ))
      )}
    </div>
  );
}

export default function PaymentPromisesPanel({
  customerCode,
  customerName,
  invoiceOptions,
  api,
}: PaymentPromisesPanelProps) {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-gray-900">Promises</h2>
          <p className="mt-1 text-xs text-gray-500">
            Promise To Pay records — independent of invoice balances.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Add Promise
        </button>
      </div>

      {api.loading && (
        <p className="mt-4 text-sm text-gray-500">Loading promises…</p>
      )}
      {api.error && <p className="mt-4 text-sm text-red-700">{api.error}</p>}

      {!api.loading && (
        <div className="mt-6 space-y-8">
          <Section
            title="Active Promises"
            emptyLabel="active promises"
            list={api.activePromises}
            api={api}
          />
          <Section
            title="Upcoming Promises"
            emptyLabel="upcoming promises"
            list={api.upcomingPromises}
            api={api}
          />
          <Section
            title="Broken Promises"
            emptyLabel="broken promises"
            list={api.brokenPromises}
            api={api}
          />
          <Section
            title="Promise History"
            emptyLabel="promise history"
            list={api.historyPromises}
            api={api}
          />
        </div>
      )}

      <AddPromiseDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        saving={api.saving}
        invoiceOptions={invoiceOptions}
        onSave={async (input) => {
          await api.add({
            customerCode,
            customerName,
            ...input,
          });
        }}
      />
    </section>
  );
}
