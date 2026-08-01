/**
 * Collection Timeline panel (Sprint 10).
 */

import { useMemo, useState } from "react";
import { useCollectionTimeline } from "../../hooks/useCollectionTimeline";
import type {
  CollectionActivity,
  CollectionActivityType,
} from "../../types/collectionActivities";
import {
  ACTIVITY_TYPE_ICON,
  MANUAL_ACTIVITY_TYPES,
  SYSTEM_ACTIVITY_TYPES,
} from "../../types/collectionActivities";
import AddCollectionNoteDialog from "./AddCollectionNoteDialog";

type CollectionTimelineProps = {
  clientCode: string;
  customerName: string;
  invoices: Array<{
    invoiceNumber: string;
    amount: number;
    dueDate: string | number | null;
    status: string;
    lastImportedAt?: string | null;
    importBatchId?: string | null;
  }>;
  active: boolean;
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const ALL_FILTER_TYPES: CollectionActivityType[] = [
  ...MANUAL_ACTIVITY_TYPES,
  "Pending Customer Created",
  "Pending Customer Resolved",
  "Imported",
  "System Event",
  "Reminder Threshold Reached",
];

export default function CollectionTimeline({
  clientCode,
  customerName,
  invoices,
  active,
}: CollectionTimelineProps) {
  const timeline = useCollectionTimeline({
    clientCode,
    customerName,
    invoices,
    enabled: active,
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CollectionActivity | null>(null);

  const invoiceOptions = useMemo(
    () =>
      [...new Set(invoices.map((i) => i.invoiceNumber).filter(Boolean))].sort(),
    [invoices]
  );

  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-gray-900">Timeline</h2>
          <p className="mt-1 text-xs text-gray-500">
            Collection activity history (newest first). Soft-delete only for
            manual notes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Add Note
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        <label className="block text-sm md:col-span-2 lg:col-span-3">
          <span className="text-gray-500">Search notes</span>
          <input
            value={timeline.filters.search}
            onChange={(e) =>
              timeline.setFilters((f) => ({ ...f, search: e.target.value }))
            }
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
            placeholder="Search note text…"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Activity Type</span>
          <select
            value={timeline.filters.activityType}
            onChange={(e) =>
              timeline.setFilters((f) => ({
                ...f,
                activityType: e.target.value as
                  | ""
                  | CollectionActivityType,
              }))
            }
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          >
            <option value="">All</option>
            {ALL_FILTER_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Invoice</span>
          <input
            value={timeline.filters.invoiceNumber}
            onChange={(e) =>
              timeline.setFilters((f) => ({
                ...f,
                invoiceNumber: e.target.value,
              }))
            }
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">User</span>
          <select
            value={timeline.filters.user}
            onChange={(e) =>
              timeline.setFilters((f) => ({ ...f, user: e.target.value }))
            }
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          >
            <option value="">All</option>
            {timeline.users.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Date from</span>
          <input
            type="date"
            value={timeline.filters.dateFrom}
            onChange={(e) =>
              timeline.setFilters((f) => ({ ...f, dateFrom: e.target.value }))
            }
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
        <label className="block text-sm">
          <span className="text-gray-500">Date to</span>
          <input
            type="date"
            value={timeline.filters.dateTo}
            onChange={(e) =>
              timeline.setFilters((f) => ({ ...f, dateTo: e.target.value }))
            }
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
          />
        </label>
      </div>

      {timeline.loading && (
        <p className="mt-4 text-sm text-gray-500">Loading timeline…</p>
      )}
      {timeline.error && (
        <p className="mt-4 text-sm text-red-700">{timeline.error}</p>
      )}

      <ul className="mt-4 space-y-3">
        {!timeline.loading && timeline.activities.length === 0 && (
          <li className="rounded-lg border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500">
            No collection activities yet.
          </li>
        )}
        {timeline.activities.map((a) => {
          const icon = ACTIVITY_TYPE_ICON[a.activityType] ?? "📌";
          const isSystem =
            a.isSystem || SYSTEM_ACTIVITY_TYPES.has(a.activityType);
          const editable = timeline.canEdit(a);

          return (
            <li
              key={a.activityId}
              className="rounded-lg border border-gray-100 bg-gray-50 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <span className="text-xl" aria-hidden>
                    {icon}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">
                      {a.activityType}
                      {isSystem && (
                        <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-medium uppercase text-gray-700">
                          System
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {formatDate(a.createdAt)} · {formatTime(a.createdAt)} ·{" "}
                      {a.createdBy || "—"}
                      {a.invoiceNumber ? ` · Invoice ${a.invoiceNumber}` : ""}
                    </p>
                  </div>
                </div>
                {!isSystem && (
                  <div className="flex gap-2">
                    {editable && (
                      <button
                        type="button"
                        className="rounded bg-white px-2 py-1 text-xs font-medium text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100"
                        onClick={() => {
                          setEditing(a);
                          setDialogOpen(true);
                        }}
                      >
                        Edit
                      </button>
                    )}
                    <button
                      type="button"
                      className="rounded bg-white px-2 py-1 text-xs font-medium text-red-700 ring-1 ring-red-100 hover:bg-red-50"
                      onClick={() => {
                        if (
                          window.confirm(
                            "Soft-delete this note? It will be hidden from the timeline."
                          )
                        ) {
                          void timeline.removeNote(a.activityId);
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm text-gray-800">
                {a.note}
              </p>
              {!isSystem && !editable && (
                <p className="mt-2 text-xs text-gray-400">
                  Edit window (24h) expired — read only.
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <AddCollectionNoteDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
        }}
        invoiceOptions={invoiceOptions}
        saving={timeline.saving}
        initial={
          editing
            ? {
                activityId: editing.activityId,
                activityType: editing.activityType,
                note: editing.note,
                invoiceNumber: editing.invoiceNumber,
              }
            : null
        }
        onSave={async (input) => {
          if (editing) {
            await timeline.editNote(editing.activityId, input);
          } else {
            await timeline.addNote(input);
          }
        }}
      />
    </section>
  );
}
