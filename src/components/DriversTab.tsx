import { db } from "../firebase/firebaseConfig";
import { collection, onSnapshot, updateDoc, doc } from "firebase/firestore";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { getAuth } from "firebase/auth";
import DriverJobToast from "./DriverJobToast";
import { localDateKeyFromMs } from "../utils/deliveryFirestore";
import {
  formatFirestoreDateTime,
  formatFirestoreTimeOnly,
} from "../utils/formatFirestoreDisplay";

type DriversTabProps = { isDriver?: boolean };

function formatPickupSectionLabel(dateKey: string): string {
  if (dateKey === "unknown") return "Unknown date";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    const d = new Date(`${dateKey}T12:00:00`);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
  }
  return dateKey;
}

function pickupRowDateKey(d: any): string {
  const ts = (x: any): number | null => {
    if (x?.toDate) return x.toDate().getTime();
    if (x instanceof Date) return x.getTime();
    if (typeof x === "number" && !Number.isNaN(x)) return x;
    if (typeof x === "string" && x.trim()) {
      const n = new Date(x).getTime();
      return Number.isNaN(n) ? null : n;
    }
    return null;
  };
  const ms = ts(d.pickedAt) ?? ts(d.createdAt) ?? null;
  if (ms == null) return "unknown";
  return localDateKeyFromMs(ms);
}

function pickupClientLabel(d: any): string {
  const dedouanementName = String(d.dedouanementName || "").trim();
  if (dedouanementName) {
    const billRef = String(d.billNumber || d.invoice || "N/A").trim() || "N/A";
    return `${dedouanementName} (${billRef})`;
  }
  return String(
    d.clientName || d.client || d.bill || "—"
  ).trim() || "—";
}

function pickupAmountLabel(d: any): string {
  const prods = d.products || [];
  let sum = 0;
  for (const p of prods) sum += Number(p.amount) || 0;
  if (sum > 0) return `Rs ${sum.toLocaleString()}`;
  const boxes = prods.reduce((s: number, p: any) => s + (p.boxes || 0), 0);
  const items = prods.reduce((s: number, p: any) => s + (p.items || 0), 0);
  return `${boxes} boxes · ${items} items`;
}

function pickupListHasIssues(d: any): boolean {
  const rows =
    Array.isArray(d.items) && d.items.length > 0 ? d.items : d.products || [];
  return rows.some((p: any) => p.issue || p.status === "issue");
}

function pickupListStatusLabel(d: any): string {
  if (pickupListHasIssues(d)) return "Has Issues";
  if (d.status === "collected") return "Completed";
  return "Pending";
}

export default function DriversTab({ isDriver = false }: DriversTabProps) {
  const [deliveries,setDeliveries] = useState<any[]>([]);
  const [checkedItems,setCheckedItems] = useState<any>({});
  const [itemStatus,setItemStatus] = useState<any>({});
  const [issueQty,setIssueQty] = useState<any>({});
  const [collected, setCollected] = useState(false);

  const auth = getAuth();
  const user = auth.currentUser;

  const [jobToastMessage, setJobToastMessage] = useState<string | null>(null);
  /** First snapshot from Firestore lists every doc as "added" — never toast on that pass. */
  const suppressDriverJobToasts = useRef(true);
  const dismissJobToast = useCallback(() => setJobToastMessage(null), []);

  // =========================
  // FETCH DATA
  // =========================
  useEffect(()=>{
    const unsub = onSnapshot(collection(db,"driversDeliveries"),(snapshot)=>{
      const data:any[] = [];
      snapshot.forEach(d=>{
        data.push({
          id: d.id,
          ...d.data()
        });
      });

      if (suppressDriverJobToasts.current) {
        suppressDriverJobToasts.current = false;
      } else if (isDriver) {
        const hasNew = snapshot
          .docChanges()
          .some((change) => change.type === "added");
        if (hasNew) {
          setJobToastMessage("New pickup job added — check the list.");
        }
      }

      setDeliveries(data);

      const checked:any = {};
      data.forEach(d=>{
        if(d.checkedItems){
          checked[d.id] = d.checkedItems;
        }
      });

      setCheckedItems(checked);
    });

    return ()=>unsub();
  },[isDriver]);

  // =========================
  // FILTER
  // =========================
  const pendingDeliveries = deliveries.filter(
    d => d.status === "pending" || d.status === "partial"
  );

  const totalBoxes = pendingDeliveries.reduce(
    (sum,d)=>sum+(d.boxes||0),0
  );

  const totalItems = pendingDeliveries.reduce(
    (sum,d)=>sum+(d.items||0),0
  );

  const groupedByDate = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const d of deliveries) {
      const key = pickupRowDateKey(d);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(d);
    }
    const keys = [...map.keys()];
    const iso = keys.filter((k) => k !== "unknown").sort((a, b) => b.localeCompare(a));
    if (keys.includes("unknown")) iso.push("unknown");
    for (const k of iso) {
      map.get(k)!.sort((a, b) => {
        const ap = a.status === "pending" || a.status === "partial" ? 0 : 1;
        const bp = b.status === "pending" || b.status === "partial" ? 0 : 1;
        if (ap !== bp) return ap - bp;
        const ta =
          a.createdAt?.toDate?.()?.getTime?.() ??
          (a.createdAt instanceof Date ? a.createdAt.getTime() : 0);
        const tb =
          b.createdAt?.toDate?.()?.getTime?.() ??
          (b.createdAt instanceof Date ? b.createdAt.getTime() : 0);
        return tb - ta;
      });
    }
    return iso.map((key) => ({ key, items: map.get(key)! }));
  }, [deliveries]);

  const [detailOpen, setDetailOpen] = useState<any | null>(null);

  useEffect(() => {
    setCollected(false);
  }, [detailOpen?.id]);

  // =========================
  // UPDATE ITEM STATUS
  // =========================
  const updateItemStatus = async (
    deliveryId:string,
    index:number,
    status:"checked" | "issue" | "not_prepared"
  )=>{
    setItemStatus((prev:any)=>({
      ...prev,
      [deliveryId]: {
        ...(prev[deliveryId] || {}),
        [index]: status
      }
    }));

    try{
      const delivery = deliveries.find(d=>d.id === deliveryId);
      if(!delivery) return;

      const updated = {
        ...(delivery.itemStatus || {}),
        [index]: status
      };

      await updateDoc(doc(db,"driversDeliveries",deliveryId),{
        itemStatus: updated
      });

    }catch(err){
      console.error("Item status save error:",err);
    }
  };

  // =========================
  // MARK AS COLLECTED
  // =========================
  const markAsCollected = async (delivery:any)=>{

    const statusMap = itemStatus[delivery.id] || {};

    const hasNotPrepared = Object.values(statusMap).includes("not_prepared");

    const items = delivery.products?.map((p:any,i:number)=>({
      ...p,
      status: statusMap[i] || "unchecked",
      issueQty: issueQty[delivery.id]?.[i] || 0
    }));

    await updateDoc(doc(db,"driversDeliveries",delivery.id),{
      status: hasNotPrepared ? "partial" : "collected",
      pickedBy: user?.email || "unknown",
      pickedAt: new Date(),
      itemStatus: statusMap,
      items
    });
    setCollected(true);
    setTimeout(() => setDetailOpen(null), 1500);
  };

  // =========================
  // UI
  // =========================
  const renderPickupWorkflow = (d: any) => {
    const totalProducts = d.products?.length || 0;
    const doneCount = Object.values(itemStatus[d.id] || {}).filter(
      (v: any) =>
        v === "checked" || v === "issue" || v === "not_prepared"
    ).length;
    const progress =
      totalProducts === 0 ? 0 : Math.round((doneCount / totalProducts) * 100);

    return (
      <div className="mt-3">
        <div className="text-xs mb-2 text-gray-600">
          Bill: {d.bill} · Progress: {progress}%
        </div>
        <div className="text-xs mb-3 space-y-2">
          {d.products?.map((p: any, i: number) => (
            <div key={i} className="border-b border-gray-100 py-2">
              <div
                className={
                  itemStatus[d.id]?.[i] === "issue"
                    ? "text-red-600 font-semibold"
                    : ""
                }
              >
                • {p.product} ({p.vintage})
              </div>
              <div className="text-gray-600">
                📦 Boxes: {p.boxes || 0} | Items: {p.items || 0}
              </div>
              {issueQty[d.id]?.[i] ? (
                <div className="text-red-500 text-xs">
                  Issue Qty: {issueQty[d.id][i]}
                </div>
              ) : null}
              <div className="flex gap-2 mt-1">
                <button
                  type="button"
                  className={`px-2 py-1 rounded text-xs ${
                    itemStatus[d.id]?.[i] === "checked"
                      ? "bg-green-600 text-white"
                      : "bg-gray-200"
                  }`}
                  onClick={() => updateItemStatus(d.id, i, "checked")}
                >
                  ✔
                </button>
                <button
                  type="button"
                  className={`px-2 py-1 rounded text-xs ${
                    itemStatus[d.id]?.[i] === "issue"
                      ? "bg-red-600 text-white"
                      : "bg-gray-200"
                  }`}
                  onClick={() => {
                    updateItemStatus(d.id, i, "issue");
                    const qty = prompt("Enter damaged / missing quantity:");
                    if (qty) {
                      setIssueQty((prev: any) => ({
                        ...prev,
                        [d.id]: {
                          ...(prev[d.id] || {}),
                          [i]: Number(qty),
                        },
                      }));
                    }
                  }}
                >
                  ⚠
                </button>
                <button
                  type="button"
                  className={`px-2 py-1 rounded text-xs ${
                    itemStatus[d.id]?.[i] === "not_prepared"
                      ? "bg-yellow-500 text-white"
                      : "bg-gray-200"
                  }`}
                  onClick={() => updateItemStatus(d.id, i, "not_prepared")}
                >
                  ⏳
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2 mt-2">
          <button
            type="button"
            className={`px-3 py-1.5 rounded text-sm ${
              collected
                ? "bg-gray-500 text-white cursor-not-allowed"
                : progress === 100
                ? "bg-green-600 text-white"
                : "bg-gray-400 text-white cursor-not-allowed"
            }`}
            disabled={doneCount !== totalProducts || collected}
            onClick={() => markAsCollected(d)}
          >
            {collected ? "Collected ✓" : "Collect"}
          </button>
        </div>
        <div className="text-xs mt-2 text-gray-600">
          <div>Status: {d.status}</div>
          {d.status === "partial" && (
            <div className="text-yellow-600">⏳ Not fully prepared</div>
          )}
          {d.pickedBy && <div>By: {d.pickedBy}</div>}
          {d.pickedAt && (
            <div>
              At:{" "}
              {formatFirestoreDateTime(d.pickedAt, { empty: "—" })}
            </div>
          )}
        </div>
      </div>
    );
  };

  const collectedDetailRows = (d: any) => {
    const rows = Array.isArray(d.items) && d.items.length > 0 ? d.items : d.products || [];
    return (
      <div className="mt-3 space-y-3 text-sm">
        <div>
          <div className="font-semibold text-gray-800 mb-1">Items</div>
          <ul className="space-y-1 text-xs text-gray-700">
            {rows.map((p: any, i: number) => (
              <li key={i}>
                {p.product || p.name || "—"} ({p.vintage || "—"}) — status:{" "}
                <span className="font-medium">{p.status || "—"}</span>
                {p.issueQty ? (
                  <span className="text-red-600"> · issue qty {p.issueQty}</span>
                ) : null}
                {p.issueNote ? (
                  <span className="text-amber-800"> · {p.issueNote}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
        {rows.some((p: any) => p.issue || p.status === "issue") && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-2 py-2 text-xs text-amber-900">
            <div className="font-semibold">Issues marked</div>
            <ul className="mt-1 list-disc pl-4">
              {rows
                .map((p: any, i: number) => ({ p, i }))
                .filter((x: { p: any }) => x.p.issue || x.p.status === "issue")
                .map((x: { p: any; i: number }) => (
                  <li key={x.i}>
                    {x.p.product || x.p.name || "—"}
                    {x.p.issueNote ? ` — ${x.p.issueNote}` : ""}
                  </li>
                ))}
            </ul>
          </div>
        )}
        {Array.isArray(d.photos) && d.photos.length > 0 && (
          <div>
            <div className="font-semibold text-gray-800 mb-2">Photos</div>
            <div className="grid grid-cols-2 gap-2">
              {d.photos.map((url: string, i: number) => (
                <img
                  key={i}
                  src={url}
                  alt=""
                  className="h-32 w-full rounded border object-cover bg-gray-50"
                />
              ))}
            </div>
          </div>
        )}
        {(() => {
          const sigs: string[] = [];
          if (typeof d.signatureUrl === "string" && d.signatureUrl.trim())
            sigs.push(d.signatureUrl.trim());
          if (Array.isArray(d.signatures))
            d.signatures.forEach((x: unknown) => {
              if (typeof x === "string" && x.trim()) sigs.push(x.trim());
            });
          if (sigs.length === 0) return null;
          return (
            <div>
              <div className="font-semibold text-gray-800 mb-2">Signatures</div>
              <div className="grid grid-cols-1 gap-2">
                {sigs.map((url, i) => (
                  <img
                    key={i}
                    src={url}
                    alt=""
                    className="max-h-40 w-full rounded border object-contain bg-white"
                  />
                ))}
              </div>
            </div>
          );
        })()}
        <div className="text-xs text-gray-600 border-t pt-2">
          {d.pickedBy && <div>Collected by: {d.pickedBy}</div>}
          {d.pickedAt && (
            <div>
              {formatFirestoreDateTime(d.pickedAt, { empty: "—" })}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 relative">
      <DriverJobToast
        message={jobToastMessage}
        onDismiss={dismissJobToast}
      />

      <h2 className="text-xl font-semibold mb-4">🚚 Deliveries to Pick</h2>

      <div className="bg-gray-100 p-4 rounded mb-6">
        <div>
          Total Boxes (pending): <b>{totalBoxes}</b>
        </div>
        <div>
          Total Items (pending): <b>{totalItems}</b>
        </div>
      </div>

      {groupedByDate.length === 0 && (
        <p className="text-sm text-gray-500 py-6 text-center border border-dashed rounded-lg">
          No pickup jobs yet.
        </p>
      )}

      {groupedByDate.map(({ key, items }) => (
        <section key={key} className="mb-8">
          <h3 className="font-semibold text-lg mb-3 border-b border-gray-200 pb-2 text-gray-900">
            {formatPickupSectionLabel(key)}
          </h3>
          <div className="space-y-2">
            {items.map((d: any) => (
              <div
                key={d.id}
                className="flex flex-col gap-2 rounded-lg border border-gray-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-gray-900">
                    {pickupClientLabel(d)}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        pickupListHasIssues(d)
                          ? "bg-amber-100 text-amber-900"
                          : d.status === "collected"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {pickupListStatusLabel(d)}
                    </span>
                    {d.status === "collected" && d.pickedAt && (
                      <span className="text-xs text-gray-500">
                        {formatFirestoreTimeOnly(d.pickedAt)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="shrink-0 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
                  onClick={() => setDetailOpen(d)}
                >
                  View Details
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}

      {detailOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Pickup details"
          onClick={() => setDetailOpen(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:max-w-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3 border-b border-gray-100 pb-2">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {pickupClientLabel(detailOpen)}
                </h3>
                <p className="text-xs text-gray-500">
                  Bill {detailOpen.bill} · {pickupAmountLabel(detailOpen)}
                </p>
              </div>
              <button
                type="button"
                className="rounded-md px-3 py-1 text-sm font-medium text-gray-600 hover:bg-gray-100"
                onClick={() => setDetailOpen(null)}
              >
                Close
              </button>
            </div>
            {detailOpen.status === "collected"
              ? collectedDetailRows(detailOpen)
              : renderPickupWorkflow(detailOpen)}
          </div>
        </div>
      )}
    </div>
  );
}
