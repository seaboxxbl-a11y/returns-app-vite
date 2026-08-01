import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ImportFileButton from "../components/ImportFileButton";
import ReleveMatchPreviewTable from "../components/ReleveMatchPreviewTable";
import UnmatchedInvoicesInspector from "../components/UnmatchedInvoicesInspector";
import {
  confirmCanalDeVenteImport,
  confirmReleveCompteImport,
  prepareCanalDeVenteImport,
  prepareReleveCompteImport,
  type PreparedCanalDeVenteImport,
  type PreparedReleveCompteImport,
} from "../services/importService";
import type {
  CanalDeVenteImportHistoryEntry,
  CanalDeVenteImportPreview,
  CanalDeVenteImportSummary,
} from "../types/canalDeVenteImport";
import type {
  ReleveCompteImportPreview,
  ReleveCompteImportSummary,
  ReleveManualResolution,
} from "../types/releveCompteImport";
import { getCanalDeVenteImportHistory } from "../utils/canalImportHistory";
import { getCanalDeVenteImportStatus } from "../utils/canalImportStatus";
import {
  applyManualResolutions,
  resolutionKey,
} from "../utils/releveCompteManualResolution";
import { removeInvoiceFromPendingCustomer } from "../services/pendingCustomerService";

function formatImportDateTime(at: number): { date: string; time: string } {
  const d = new Date(at);
  const date = d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const time = d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return { date, time };
}

type ActiveSummary =
  | { kind: "canal"; data: CanalDeVenteImportSummary }
  | { kind: "releve"; data: ReleveCompteImportSummary };

/**
 * Import Centre — Canal de Vente + Relevé Compte (preview then confirm).
 */
export default function ImportCentrePage() {
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState<"canal" | "releve" | null>(null);

  const [preparedCanal, setPreparedCanal] =
    useState<PreparedCanalDeVenteImport | null>(null);
  const [canalPreview, setCanalPreview] =
    useState<CanalDeVenteImportPreview | null>(null);

  const [preparedReleve, setPreparedReleve] =
    useState<PreparedReleveCompteImport | null>(null);
  const [relevePreview, setRelevePreview] =
    useState<ReleveCompteImportPreview | null>(null);
  /** Preview-session only — never written to Firestore. */
  const [manualResolutions, setManualResolutions] = useState<
    Map<string, ReleveManualResolution>
  >(() => new Map());

  const [summary, setSummary] = useState<ActiveSummary | null>(null);
  const [historyTick, setHistoryTick] = useState(0);

  const releveSession = useMemo(
    () =>
      relevePreview
        ? applyManualResolutions(relevePreview, manualResolutions)
        : null,
    [relevePreview, manualResolutions]
  );

  const clearPreviews = () => {
    setPreparedCanal(null);
    setCanalPreview(null);
    setPreparedReleve(null);
    setRelevePreview(null);
    setManualResolutions(new Map());
  };

  const handleCanalFile = async (file: File) => {
    setPreparing("canal");
    setSummary(null);
    clearPreviews();
    try {
      const result = await prepareCanalDeVenteImport(file);
      if (!result.ok) {
        setSummary({ kind: "canal", data: result.summary });
        return;
      }
      setPreparedCanal(result.prepared);
      setCanalPreview(result.prepared.preview);
    } catch (e) {
      setSummary({
        kind: "canal",
        data: {
          title: "Canal de Vente Import Failed",
          success: false,
          rowsRead: 0,
          rowsImported: 0,
          newCustomers: 0,
          updatedCustomers: 0,
          duplicateClientCodes: 0,
          duplicateTickets: 0,
          rowsSkipped: 0,
          errors: [
            e instanceof Error ? e.message : "Unexpected error during prepare.",
          ],
          durationMs: 0,
        },
      });
    } finally {
      setPreparing(null);
    }
  };

  const handleReleveFile = async (file: File) => {
    setPreparing("releve");
    setSummary(null);
    clearPreviews();
    try {
      const result = await prepareReleveCompteImport(file);
      if (!result.ok) {
        setSummary({ kind: "releve", data: result.summary });
        return;
      }
      setPreparedReleve(result.prepared);
      setRelevePreview(result.prepared.preview);
      setManualResolutions(new Map());
    } catch (e) {
      setSummary({
        kind: "releve",
        data: {
          title: "Relevé Compte Import Failed",
          success: false,
          rowsRead: 0,
          automaticMatches: 0,
          invoicesCreated: 0,
          invoicesSkipped: 0,
          invoicesSettled: 0,
          invoicesReopened: 0,
          pendingCustomersCreated: 0,
          manualMatches: 0,
          importBatchId: "",
          timestamp: new Date().toISOString(),
          importedBy: "",
          fileName: "",
          importStatus: "Failed",
          errors: [
            e instanceof Error ? e.message : "Unexpected error during prepare.",
          ],
          durationMs: 0,
        },
      });
    } finally {
      setPreparing(null);
    }
  };

  const handleCancelPreview = () => {
    clearPreviews();
  };

  const handleConfirmReleve = async () => {
    if (!preparedReleve || !releveSession) return;
    if (releveSession.remainingUnmatched > 0) return;
    setBusy(true);
    try {
      const result = await confirmReleveCompteImport(
        preparedReleve,
        manualResolutions
      );
      setSummary({ kind: "releve", data: result });
      clearPreviews();
    } catch (e) {
      setSummary({
        kind: "releve",
        data: {
          title: "Relevé Compte Synchronization Failed",
          success: false,
          rowsRead: preparedReleve.rowsRead,
          automaticMatches: 0,
          invoicesCreated: 0,
          invoicesSkipped: 0,
          invoicesSettled: 0,
          invoicesReopened: 0,
          pendingCustomersCreated: 0,
          manualMatches: 0,
          importBatchId: "",
          timestamp: new Date().toISOString(),
          importedBy: "",
          fileName: preparedReleve.fileName,
          importStatus: "Failed",
          errors: [
            e instanceof Error ? e.message : "Unexpected error during sync.",
          ],
          durationMs: 0,
        },
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCanal = async () => {
    if (!preparedCanal) return;
    setBusy(true);
    try {
      const result = await confirmCanalDeVenteImport(preparedCanal);
      setSummary({ kind: "canal", data: result });
      clearPreviews();
      setHistoryTick((n) => n + 1);
    } catch (e) {
      setSummary({
        kind: "canal",
        data: {
          title: "Canal de Vente Import Failed",
          success: false,
          rowsRead: preparedCanal.rowsRead,
          rowsImported: 0,
          newCustomers: 0,
          updatedCustomers: 0,
          duplicateClientCodes: preparedCanal.duplicateClientCodes,
          duplicateTickets: preparedCanal.duplicateTickets,
          rowsSkipped: preparedCanal.rowsSkipped,
          errors: [
            e instanceof Error ? e.message : "Unexpected error during import.",
          ],
          durationMs: 0,
        },
      });
      setHistoryTick((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  void historyTick;
  const statusView = getCanalDeVenteImportStatus();
  const when = statusView
    ? formatImportDateTime(statusView.lastImportAt)
    : null;
  const history: CanalDeVenteImportHistoryEntry[] =
    getCanalDeVenteImportHistory();

  const locked = busy || preparing != null;

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">
                Import Centre
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Import Canal de Vente reference data or Relevé Compte financial
                records (.xls / .xlsx). Preview before write.
              </p>
            </div>
            <Link
              to="/credit-control"
              className="inline-flex rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300"
            >
              Back to Credit Control
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap gap-3 items-center">
            <ImportFileButton
              label={
                preparing === "canal"
                  ? "Reading file…"
                  : busy && preparedCanal
                    ? "Importing…"
                    : "Import Canal de Vente"
              }
              accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={locked}
              onFileSelected={(file) => {
                if (!locked) void handleCanalFile(file);
              }}
            />
            <ImportFileButton
              label={
                preparing === "releve"
                  ? "Reading file…"
                  : busy && preparedReleve
                    ? "Importing…"
                    : "Import Relevé Compte"
              }
              accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={locked}
              onFileSelected={(file) => {
                if (!locked) void handleReleveFile(file);
              }}
            />
            {locked && (
              <span className="text-sm text-gray-500">Please wait…</span>
            )}
          </div>
        </div>

        {canalPreview && preparedCanal && (
          <div className="rounded-xl border border-blue-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              Canal de Vente — Import Preview
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Review the plan. Nothing is written to Firestore until you click
              Import.
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
              <div>
                <dt className="text-gray-500">File name</dt>
                <dd className="font-medium text-gray-900 break-all">
                  {canalPreview.fileName}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Total rows detected</dt>
                <dd className="font-medium text-gray-900">
                  {canalPreview.totalRows}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Valid rows</dt>
                <dd className="font-medium text-gray-900">
                  {canalPreview.validRows}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Invalid rows</dt>
                <dd className="font-medium text-gray-900">
                  {canalPreview.invalidRows}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Customers to create</dt>
                <dd className="font-medium text-gray-900">
                  {canalPreview.customersToCreate}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Customers to update</dt>
                <dd className="font-medium text-gray-900">
                  {canalPreview.customersToUpdate}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Duplicate client codes</dt>
                <dd className="font-medium text-gray-900">
                  {canalPreview.duplicateClientCodes}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Duplicate invoice numbers</dt>
                <dd className="font-medium text-gray-900">
                  {canalPreview.duplicateInvoiceNumbers}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Invoice references to store</dt>
                <dd className="font-medium text-gray-900">
                  {canalPreview.ticketsToStore}
                </dd>
              </div>
            </dl>
            {canalPreview.errors.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-gray-800">
                  Errors / notes
                </h3>
                <ul className="mt-2 max-h-40 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-gray-600">
                  {canalPreview.errors.slice(0, 40).map((msg, i) => (
                    <li key={`${i}-${msg.slice(0, 20)}`}>{msg}</li>
                  ))}
                  {canalPreview.errors.length > 40 && (
                    <li>…and {canalPreview.errors.length - 40} more</li>
                  )}
                </ul>
              </div>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleCancelPreview}
                className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmCanal()}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {busy ? "Importing…" : "Import"}
              </button>
            </div>
          </div>
        )}

        {relevePreview && preparedReleve && releveSession && (
          <div className="rounded-xl border border-indigo-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              Relevé Compte — Matching Preview
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Invoice Number → Client Code via{" "}
              <code className="text-xs">cc_invoiceClientLinks</code> → Reference
              Customer. Preview only — no Firestore writes. Never matches on Nom.
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
              <div>
                <dt className="text-gray-500">Rows Read</dt>
                <dd className="font-medium text-gray-900">
                  {relevePreview.rowsRead}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Automatic Matches</dt>
                <dd className="font-medium text-green-800">
                  {releveSession.automaticMatches}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Resolved Manually</dt>
                <dd className="font-medium text-green-800">
                  {releveSession.resolvedManually}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Pending Customers</dt>
                <dd className="font-medium text-amber-800">
                  {releveSession.pendingCustomers}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Remaining Unmatched</dt>
                <dd className="font-medium text-amber-800">
                  {releveSession.remainingUnmatched}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Unique Customers</dt>
                <dd className="font-medium text-gray-900">
                  {releveSession.uniqueCustomers}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Duplicate Invoices</dt>
                <dd className="font-medium text-gray-900">
                  {relevePreview.duplicateInvoices}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Ready To Import</dt>
                <dd className="font-medium text-gray-900">
                  {releveSession.readyToImport}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Skipped</dt>
                <dd className="font-medium text-gray-900">
                  {relevePreview.skipped}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Match %</dt>
                <dd className="font-medium text-gray-900">
                  {releveSession.matchPercentage}%
                </dd>
              </div>
            </dl>

            {relevePreview.topUnmatchedReasons.length > 0 &&
              releveSession.remainingUnmatched > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-gray-800">
                  Top unmatched reasons
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-600">
                  {relevePreview.topUnmatchedReasons.slice(0, 5).map((r) => (
                    <li key={r.reason}>
                      {r.reason}: {r.count}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <ReleveMatchPreviewTable rows={releveSession.matchRows} />

            <UnmatchedInvoicesInspector
              unmatchedRows={releveSession.unmatchedRows}
              resolvedRows={releveSession.resolvedRows}
              pendingRows={releveSession.pendingRows}
              resolutions={manualResolutions}
              onAssign={(resolution) => {
                setManualResolutions((prev) => {
                  const key = resolutionKey(resolution);
                  const previous = prev.get(key);
                  if (
                    previous?.kind === "pending_customer" &&
                    previous.pendingCustomerId &&
                    (resolution.kind !== "pending_customer" ||
                      resolution.pendingCustomerId !==
                        previous.pendingCustomerId)
                  ) {
                    void removeInvoiceFromPendingCustomer(
                      previous.pendingCustomerId,
                      previous.invoiceNumber
                    ).catch(() => undefined);
                  }
                  const next = new Map(prev);
                  next.set(key, resolution);
                  return next;
                });
              }}
              onClear={async (key) => {
                const previous = manualResolutions.get(key);
                if (
                  previous?.kind === "pending_customer" &&
                  previous.pendingCustomerId
                ) {
                  try {
                    await removeInvoiceFromPendingCustomer(
                      previous.pendingCustomerId,
                      previous.invoiceNumber
                    );
                  } catch {
                    // Session clear still proceeds; Firestore may deny if rules missing.
                  }
                }
                setManualResolutions((prev) => {
                  const next = new Map(prev);
                  next.delete(key);
                  return next;
                });
              }}
            />

            {relevePreview.errors.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-gray-800">
                  Parse notes
                </h3>
                <ul className="mt-2 max-h-40 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-gray-600">
                  {relevePreview.errors.slice(0, 40).map((msg, i) => (
                    <li key={`r-${i}-${msg.slice(0, 20)}`}>{msg}</li>
                  ))}
                  {relevePreview.errors.length > 40 && (
                    <li>…and {relevePreview.errors.length - 40} more</li>
                  )}
                </ul>
              </div>
            )}
            <div className="mt-6 flex flex-col gap-2">
              {releveSession.remainingUnmatched > 0 && (
                <p className="text-sm font-medium text-amber-800">
                  Resolve all unmatched invoices before synchronizing.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCancelPreview}
                  className="rounded-lg bg-gray-200 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-300 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || releveSession.remainingUnmatched > 0}
                  title={
                    releveSession.remainingUnmatched > 0
                      ? "Resolve all unmatched invoices before synchronizing."
                      : "Synchronize invoices with Firestore"
                  }
                  onClick={() => void handleConfirmReleve()}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? "Synchronizing…" : "Import"}
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm max-w-sm">
          <h2 className="text-sm font-semibold text-gray-900">Import Status</h2>
          <p className="mt-2 text-sm text-gray-700">Canal de Vente</p>
          <p className="mt-1 text-xs text-gray-500">Last Import</p>
          {when ? (
            <>
              <p className="text-sm text-gray-900">{when.date}</p>
              <p className="text-sm text-gray-900">{when.time}</p>
              <p className="mt-2 text-sm text-gray-700">
                Status{" "}
                {statusView?.status === "success"
                  ? "✅ Up to date"
                  : "⚠️ Last import failed"}
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-500 mt-1">No import yet</p>
          )}
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-900">Import History</h2>
          <p className="mt-1 text-xs text-gray-500">
            Successful Canal de Vente imports (this browser).
          </p>
          {history.length === 0 ? (
            <p className="mt-3 text-sm text-gray-500">No successful imports yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-gray-100">
              {history.slice(0, 10).map((h) => {
                const t = formatImportDateTime(h.importedAt);
                return (
                  <li
                    key={`${h.importedAt}-${h.fileName}`}
                    className="py-3 text-sm"
                  >
                    <div className="font-medium text-gray-900">
                      {t.date} {t.time}
                    </div>
                    <div className="text-gray-600">
                      {h.fileName} · {h.user}
                    </div>
                    <div className="text-gray-500 text-xs mt-1">
                      Rows {h.totalRows} · Created {h.customersCreated} · Updated{" "}
                      {h.customersUpdated} · Skipped {h.rowsSkipped} ·{" "}
                      {(h.durationMs / 1000).toFixed(1)}s
                      {h.errors.length > 0 ? ` · Notes ${h.errors.length}` : ""}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {summary?.kind === "canal" && (
          <div
            className={`rounded-xl border p-6 shadow-sm ${
              summary.data.success
                ? "border-green-100 bg-white"
                : "border-red-100 bg-white"
            }`}
          >
            <h2
              className={`text-lg font-semibold ${
                summary.data.success ? "text-green-800" : "text-red-800"
              }`}
            >
              {summary.data.title}
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
              <div>
                <dt className="text-gray-500">Rows Read</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.rowsRead}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Rows Imported</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.rowsImported}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">New Customers</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.newCustomers}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Updated Customers</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.updatedCustomers}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Duplicate Client Codes</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.duplicateClientCodes}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Duplicate Tickets</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.duplicateTickets}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Rows Skipped</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.rowsSkipped}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Import Duration</dt>
                <dd className="font-medium text-gray-900">
                  {(summary.data.durationMs / 1000).toFixed(1)}s
                </dd>
              </div>
            </dl>
            {summary.data.errors.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-gray-800">
                  {summary.data.success ? "Notes" : "Errors"}
                </h3>
                <ul className="mt-2 max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-gray-600">
                  {summary.data.errors.slice(0, 50).map((msg, i) => (
                    <li key={`${i}-${msg.slice(0, 24)}`}>{msg}</li>
                  ))}
                  {summary.data.errors.length > 50 && (
                    <li>…and {summary.data.errors.length - 50} more</li>
                  )}
                </ul>
              </div>
            )}
          </div>
        )}

        {summary?.kind === "releve" && (
          <div
            className={`rounded-xl border p-6 shadow-sm ${
              summary.data.success
                ? "border-green-100 bg-white"
                : "border-red-100 bg-white"
            }`}
          >
            <h2
              className={`text-lg font-semibold ${
                summary.data.success ? "text-green-800" : "text-red-800"
              }`}
            >
              {summary.data.title}
            </h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm md:grid-cols-3">
              <div>
                <dt className="text-gray-500">Batch ID</dt>
                <dd className="font-medium text-gray-900 text-xs break-all">
                  {summary.data.importBatchId || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Import Time</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.timestamp
                    ? new Date(summary.data.timestamp).toLocaleString("en-GB")
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Import Status</dt>
                <dd
                  className={`font-medium ${
                    summary.data.alreadySynchronized
                      ? "text-blue-800"
                      : summary.data.success
                        ? "text-green-800"
                        : "text-red-800"
                  }`}
                >
                  {summary.data.alreadySynchronized
                    ? "Already synchronized"
                    : summary.data.importStatus ??
                      (summary.data.success ? "Success" : "Failed")}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Rows Read</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.rowsRead}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Automatic Matches</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.automaticMatches ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">New Invoices</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.invoicesCreated}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Skipped</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.invoicesSkipped}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Settled</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.invoicesSettled}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Reopened</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.invoicesReopened}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Pending Customers</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.pendingCustomersCreated}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Manual Matches</dt>
                <dd className="font-medium text-gray-900">
                  {summary.data.manualMatches}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Duration</dt>
                <dd className="font-medium text-gray-900">
                  {(summary.data.durationMs / 1000).toFixed(1)}s
                </dd>
              </div>
              {summary.data.importedBy ? (
                <div>
                  <dt className="text-gray-500">Imported By</dt>
                  <dd className="font-medium text-gray-900">
                    {summary.data.importedBy}
                  </dd>
                </div>
              ) : null}
            </dl>
            {summary.data.errors.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-gray-800">Notes / Errors</h3>
                <ul className="mt-2 max-h-40 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-gray-600">
                  {summary.data.errors.slice(0, 40).map((msg, i) => (
                    <li key={`rs-${i}-${msg.slice(0, 20)}`}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
