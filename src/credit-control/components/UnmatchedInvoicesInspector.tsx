import { useMemo, useState } from "react";
import type {
  ReleveCompteMatchRow,
  ReleveManualResolution,
} from "../types/releveCompteImport";
import { resolutionKey } from "../utils/releveCompteManualResolution";
import CreatePendingCustomerModal from "./CreatePendingCustomerModal";
import ManualCustomerResolveModal from "./ManualCustomerResolveModal";

type UnmatchedInvoicesInspectorProps = {
  unmatchedRows: ReleveCompteMatchRow[];
  resolvedRows: ReleveCompteMatchRow[];
  pendingRows: ReleveCompteMatchRow[];
  resolutions: ReadonlyMap<string, ReleveManualResolution>;
  onAssign: (resolution: ReleveManualResolution) => void;
  onClear: (key: string) => void | Promise<void>;
};

function csvEscape(value: string | number): string {
  const s = String(value ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function buildCsv(rows: ReleveCompteMatchRow[]): string {
  const header = [
    "Invoice Number",
    "Document Type",
    "Customer Name",
    "Due Date",
    "Amount",
    "Unmatched Reason",
  ];
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push(
      [
        csvEscape(r.invoiceNumber),
        csvEscape(r.documentType),
        csvEscape(r.customerName),
        csvEscape(r.dueDate),
        csvEscape(r.amount),
        csvEscape(r.unmatchedReason),
      ].join(",")
    );
  }
  return lines.join("\r\n");
}

/**
 * Inspector for unmatched / manually resolved / pending Relevé invoices.
 * Pending customers write to cc_pendingCustomers only — never customer master.
 */
export default function UnmatchedInvoicesInspector({
  unmatchedRows,
  resolvedRows,
  pendingRows,
  resolutions,
  onAssign,
  onClear,
}: UnmatchedInvoicesInspectorProps) {
  const [copied, setCopied] = useState(false);
  const [assignTarget, setAssignTarget] =
    useState<ReleveCompteMatchRow | null>(null);
  const [pendingTarget, setPendingTarget] =
    useState<ReleveCompteMatchRow | null>(null);

  const sortedUnmatched = useMemo(
    () =>
      [...unmatchedRows].sort((a, b) =>
        a.invoiceNumber.localeCompare(b.invoiceNumber, undefined, {
          sensitivity: "base",
          numeric: true,
        })
      ),
    [unmatchedRows]
  );

  const sortedResolved = useMemo(
    () =>
      [...resolvedRows].sort((a, b) =>
        a.invoiceNumber.localeCompare(b.invoiceNumber, undefined, {
          sensitivity: "base",
          numeric: true,
        })
      ),
    [resolvedRows]
  );

  const sortedPending = useMemo(
    () =>
      [...pendingRows].sort((a, b) =>
        a.invoiceNumber.localeCompare(b.invoiceNumber, undefined, {
          sensitivity: "base",
          numeric: true,
        })
      ),
    [pendingRows]
  );

  const handleExportCsv = () => {
    const csv = buildCsv(sortedUnmatched);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `releve-unmatched-invoices-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyInvoiceNumbers = async () => {
    const text = sortedUnmatched
      .map((r) => r.invoiceNumber)
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const currentAssignResolution = assignTarget
    ? resolutions.get(resolutionKey(assignTarget)) ?? null
    : null;

  return (
    <>
      <section
        className={`mt-6 rounded-xl border p-5 ${
          sortedUnmatched.length === 0
            ? "border-green-100 bg-green-50/40"
            : "border-amber-200 bg-amber-50/30"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-gray-900">
              Unmatched Invoices
            </h3>
            <p className="mt-1 text-sm text-gray-600">
              Remaining unmatched:{" "}
              <span
                className={`font-semibold ${
                  sortedUnmatched.length === 0
                    ? "text-green-800"
                    : "text-amber-800"
                }`}
              >
                {sortedUnmatched.length}
              </span>
              {sortedUnmatched.length > 0 ? " · sorted by Invoice Number" : ""}
            </p>
          </div>
          {sortedUnmatched.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyInvoiceNumbers()}
                className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50"
              >
                {copied ? "Copied" : "Copy invoice numbers"}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50"
              >
                Export CSV
              </button>
            </div>
          )}
        </div>

        {sortedUnmatched.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-amber-100 text-left text-sm">
              <thead className="bg-white/80">
                <tr>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Invoice Number
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Document Type
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Customer Name
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">Due Date</th>
                  <th className="px-3 py-2 font-medium text-gray-600">Amount</th>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Unmatched Reason
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-50 bg-white">
                {sortedUnmatched.map((r) => (
                  <tr key={`u-${r.rowNumber}-${r.invoiceNumber}`}>
                    <td className="px-3 py-2 font-medium text-gray-900">
                      {r.invoiceNumber || "—"}
                    </td>
                    <td className="px-3 py-2 text-gray-800">
                      {r.documentType || "—"}
                    </td>
                    <td className="px-3 py-2 text-gray-800">
                      {r.customerName || "—"}
                    </td>
                    <td className="px-3 py-2 text-gray-800 whitespace-nowrap">
                      {r.dueDate || "—"}
                    </td>
                    <td className="px-3 py-2 text-gray-800 tabular-nums">
                      {Number.isFinite(r.amount)
                        ? r.amount.toLocaleString()
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-amber-900">
                      {r.unmatchedReason}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap">
                        <button
                          type="button"
                          onClick={() => setAssignTarget(r)}
                          className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          Assign Existing Customer
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingTarget(r)}
                          className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700"
                        >
                          Create Pending Customer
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

      {sortedResolved.length > 0 && (
        <section className="mt-4 rounded-xl border border-green-200 bg-green-50/40 p-5">
          <h3 className="text-base font-semibold text-gray-900">
            Resolved Manually
          </h3>
          <p className="mt-1 text-sm text-gray-600">
            Assigned to existing Canal customers (session only). Total:{" "}
            <span className="font-semibold text-green-800">
              {sortedResolved.length}
            </span>
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-green-100 text-left text-sm">
              <thead className="bg-white/80">
                <tr>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Invoice Number
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Assigned Client Code
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Customer Name (Relevé)
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">Status</th>
                  <th className="px-3 py-2 font-medium text-gray-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-green-50 bg-white">
                {sortedResolved.map((r) => {
                  const key = resolutionKey(r);
                  const res = resolutions.get(key);
                  const existing =
                    res?.kind === "existing_customer" ? res : null;
                  return (
                    <tr key={`r-${r.rowNumber}-${r.invoiceNumber}`}>
                      <td className="px-3 py-2 font-medium text-gray-900">
                        {r.invoiceNumber || "—"}
                      </td>
                      <td className="px-3 py-2 text-gray-800">
                        {r.clientCode || existing?.clientCode || "—"}
                      </td>
                      <td className="px-3 py-2 text-gray-800">
                        {r.customerName || "—"}
                        {existing?.customerName ? (
                          <span className="block text-xs text-gray-500">
                            Assigned: {existing.customerName}
                            {existing.prenom ? ` / ${existing.prenom}` : ""}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2">
                        <span className="inline-flex rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800">
                          Resolved Manually
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setAssignTarget(r)}
                            className="rounded-lg bg-white px-3 py-1 text-xs font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50"
                          >
                            Change
                          </button>
                          <button
                            type="button"
                            onClick={() => void onClear(key)}
                            className="rounded-lg bg-white px-3 py-1 text-xs font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50"
                          >
                            Clear
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {sortedPending.length > 0 && (
        <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50/40 p-5">
          <h3 className="text-base font-semibold text-gray-900">
            Pending Customers
          </h3>
          <p className="mt-1 text-sm text-gray-600">
            Placeholders in{" "}
            <code className="text-xs">cc_pendingCustomers</code> — not in the
            customer master. Total:{" "}
            <span className="font-semibold text-amber-800">
              {sortedPending.length}
            </span>
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-amber-100 text-left text-sm">
              <thead className="bg-white/80">
                <tr>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Invoice Number
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Customer Name
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">
                    Document Type
                  </th>
                  <th className="px-3 py-2 font-medium text-gray-600">Amount</th>
                  <th className="px-3 py-2 font-medium text-gray-600">Status</th>
                  <th className="px-3 py-2 font-medium text-gray-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-50 bg-white">
                {sortedPending.map((r) => {
                  const key = resolutionKey(r);
                  return (
                    <tr key={`p-${r.rowNumber}-${r.invoiceNumber}`}>
                      <td className="px-3 py-2 font-medium text-gray-900">
                        {r.invoiceNumber || "—"}
                      </td>
                      <td className="px-3 py-2 text-gray-800">
                        {r.customerName || "—"}
                      </td>
                      <td className="px-3 py-2 text-gray-800">
                        {r.documentType || "—"}
                      </td>
                      <td className="px-3 py-2 text-gray-800 tabular-nums">
                        {Number.isFinite(r.amount)
                          ? r.amount.toLocaleString()
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                          Pending Customer
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setAssignTarget(r)}
                            className="rounded-lg bg-white px-3 py-1 text-xs font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50"
                          >
                            Assign Existing Instead
                          </button>
                          <button
                            type="button"
                            onClick={() => void onClear(key)}
                            className="rounded-lg bg-white px-3 py-1 text-xs font-medium text-gray-800 ring-1 ring-gray-200 hover:bg-gray-50"
                          >
                            Clear
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ManualCustomerResolveModal
        open={assignTarget != null}
        invoice={assignTarget}
        currentResolution={currentAssignResolution}
        onClose={() => setAssignTarget(null)}
        onAssign={(resolution) => {
          onAssign(resolution);
          setAssignTarget(null);
        }}
        onClear={() => {
          if (assignTarget) {
            void onClear(resolutionKey(assignTarget));
          }
          setAssignTarget(null);
        }}
      />

      <CreatePendingCustomerModal
        open={pendingTarget != null}
        invoice={pendingTarget}
        onClose={() => setPendingTarget(null)}
        onCreated={(resolution) => {
          onAssign(resolution);
          setPendingTarget(null);
        }}
      />
    </>
  );
}
