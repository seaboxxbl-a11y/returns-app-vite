/* eslint-disable @typescript-eslint/no-explicit-any */
import { db } from "../firebase/firebaseConfig";
import {
  collection,
  onSnapshot,
  updateDoc,
  doc,
  addDoc,
  query,
  where,
  getDocs,
  deleteDoc,
} from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import {
  isPickupDeliveryDone,
  isPickupMatchedToBill,
} from "../utils/pickupDedouanementMatch";
import {
  dedouanementBillRowMatchesTargets,
  resolveDedouanementBillUpdateTargets,
} from "../utils/dedouanementBillFirestore";
import { hasRole } from "../utils/permissions";
import { formatFirestoreDateTime } from "../utils/formatFirestoreDisplay";

function isLikelyUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id.trim()
  );
}

function computeGroupedBills(bills: any) {
  return Object.values(
    (bills || []).reduce((acc: any, row: any) => {
      const id =
        row.billEntryId && String(row.billEntryId).trim()
          ? String(row.billEntryId).trim()
          : "";
      const key = id ? id : `legacy:${String(row.bill ?? "")}`;

      if (!acc[key]) {
        acc[key] = { ...row, products: [], billEntryIds: [] };
      }

      acc[key].products.push(row);

      if (id && !acc[key].billEntryIds.includes(id)) {
        acc[key].billEntryIds.push(id);
      }

      if (row.amount !== undefined) {
        acc[key].amount = Number(row.amount) || 0;
      }

      if (row.paymentStatus) acc[key].paymentStatus = row.paymentStatus;
      if (row.deliveryStatus) acc[key].deliveryStatus = row.deliveryStatus;
      if (row.collected) acc[key].collected = row.collected;
      if (row.piReceived) acc[key].piReceived = row.piReceived;
      if (row.draftChecked) acc[key].draftChecked = row.draftChecked;

      return acc;
    }, {})
  );
}

function billGroupStateKey(bill: any): string {
  const ids = Array.isArray(bill.billEntryIds)
    ? bill.billEntryIds.filter(
        (x: unknown): x is string =>
          typeof x === "string" && x.trim() !== ""
      )
    : [];
  if (ids.length) return [...ids].sort().join("|");
  return `legacy:${String(bill.bill ?? "")}`;
}

type SheetBillGroup = {
  name: string;
  sheetId: string;
  bills: any[];
};

function isBillFirestoreCollected(bill: any) {
  const s = bill.collected?.status;
  return typeof s === "string" && s.trim().toLowerCase() === "collected";
}

function isPickupDedouanementDoc(d: any) {
  const t = String(d?.type ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  return t === "pickup_dedouanement";
}

/** Parse DD.MM.YY from sheet name; bis N defaults to 0 (base file before bis 1). */
function parseDedouanementSortKey(name: string): { dateMs: number; bis: number } {
  const m = name.match(/(\d{2})\.(\d{2})\.(\d{2})/);
  let dateMs = 0;
  if (m) {
    const dd = parseInt(m[1], 10);
    const mm = parseInt(m[2], 10);
    const yy = parseInt(m[3], 10);
    const fullY = yy + (yy >= 70 ? 1900 : 2000);
    const t = new Date(fullY, mm - 1, dd).getTime();
    dateMs = Number.isNaN(t) ? 0 : t;
  }
  const bisM = name.match(/\bbis\s*(\d+)\b/i);
  const bis = bisM ? parseInt(bisM[1], 10) : 0;
  return { dateMs, bis };
}

function compareDedouanementSheetsByName(a: any, b: any): number {
  const ka = parseDedouanementSortKey(String(a?.name ?? ""));
  const kb = parseDedouanementSortKey(String(b?.name ?? ""));
  if (ka.dateMs !== kb.dateMs) return kb.dateMs - ka.dateMs;
  return kb.bis - ka.bis;
}

/** Matching driversDeliveries doc for this grouped bill (same predicate everywhere). */
function getPickupMatchForBill(bill: any, pickupDeliveries: any[]) {
  return pickupDeliveries.find(
    (d) =>
      isPickupDedouanementDoc(d) &&
      isPickupDeliveryDone(d.status) &&
      isPickupMatchedToBill(d, bill)
  );
}

/**
 * TRUE if: Firestore collected.status is collected, OR a completed pickup_dedouanement
 * matches this bill via isPickupMatchedToBill.
 */
function billShowsCollected(bill: any, pickupDeliveries: any[]) {
  if (isBillFirestoreCollected(bill)) return true;
  return getPickupMatchForBill(bill, pickupDeliveries) != null;
}

function BillIssuesBlock({ bill }: { bill: any }) {
  const issues = (bill.products || []).filter((p: any) => p.issue);
  if (!issues.length) return null;
  return (
    <div className="mb-2 rounded-md border border-amber-200 bg-amber-50 px-2 py-2 text-xs text-amber-900">
      <div className="font-semibold">⚠️ Issue detected</div>
      <ul className="mt-1 list-disc space-y-0.5 pl-4">
        {issues.map((p: any, idx: number) => (
          <li key={idx}>
            <span className="font-medium">{p.product || p.name || "—"}</span>
            {p.issueNote != null && String(p.issueNote).trim() !== ""
              ? ` → ${p.issueNote}`
              : ""}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CustomsTab() {

  const [sheets,setSheets] = useState<any[]>([]);
  const [selectedSheet,setSelectedSheet] = useState<any | null>(null);
  const [search,setSearch] = useState("");
  const [productSearch,setProductSearch] = useState("");
  const [filter,setFilter] = useState("all");
  const [uploadMsg,setUploadMsg] = useState("");
  const [amountInputs,setAmountInputs] = useState<any>({});
  const [userData, setUserData] = useState<any>(null);
  const [pickupDeliveries, setPickupDeliveries] = useState<any[]>([]);

  // =========================
  // SEND TO DRIVERS
  // =========================
const sendToDrivers = async (bill:any) => {
  const products = bill?.products;
  if (!Array.isArray(products) || products.length === 0) {
    return;
  }
  const sourceBillEntryIds = resolveDedouanementBillUpdateTargets(bill);
  await addDoc(collection(db,"driversDeliveries"),{
    bill: bill.bill,
    billNumber: bill.bill,
    sourceBillEntryIds,
    dedouanementName: bill.sheetName ?? "",
    boxes: bill.products?.reduce((s:any,p:any)=>s+(p.boxes||0),0),
    items: bill.products?.reduce((s:any,p:any)=>s+(p.items||0),0),
    products: bill.products || [],
    status: "pending",
    type: "pickup_dedouanement",
    createdAt: new Date()
  });
};

  // =========================
  // FORMAT DATE
  // =========================
  const formatDate = (d:any)=>{
    if(!d) return "-";
    try{
      return d?.toDate
        ? d.toDate().toLocaleDateString()
        : new Date(d).toLocaleDateString();
    }catch{
      return "-";
    }
  };

  const collectedStatusText = (bill: any) => {
    if (!billShowsCollected(bill, pickupDeliveries)) {
      return "Not collected";
    }
    if (isBillFirestoreCollected(bill)) {
      return `✅ Collected: ${formatDate(bill.collected.date)}${
        bill.collected?.by ? ` by ${bill.collected.by}` : ""
      }`;
    }
    const d = getPickupMatchForBill(bill, pickupDeliveries);
    if (d) {
      const when = d.pickedAt
        ? formatFirestoreDateTime(d.pickedAt, { empty: "—" })
        : "—";
      return `✅ Picked up: ${when}${d.pickedBy ? ` by ${d.pickedBy}` : ""}`;
    }
    return "✅ Collected";
  };

  // =========================
  // PAYMENT DEADLINE
  // =========================
  const getPaymentInfo = (piDate:any, paymentStatus:any)=>{
    if(!piDate || paymentStatus?.status==="paid") return null;

    const pi = piDate?.toDate ? piDate.toDate() : new Date(piDate);
    const deadline = new Date(pi);
    deadline.setDate(deadline.getDate() + 14);

    const today = new Date();
    const diff = Math.ceil((deadline.getTime() - today.getTime())/(1000*60*60*24));

    if(diff < 0) return { text:"❌ Overdue", color:"text-red-600" };
    if(diff <= 3) return { text:`⚠ ${diff} days left`, color:"text-orange-500" };
    return { text:`⏳ ${diff} days`, color:"text-gray-500" };
  };

  // =========================
  // FETCH DATA
  // =========================
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "driversDeliveries"), (snapshot) => {
      const rows: any[] = [];
      snapshot.forEach((d) => rows.push({ id: d.id, ...d.data() }));
      setPickupDeliveries(rows);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "dedouanements"), (snapshot) => {
      snapshot.docs.forEach((doc) => {
        console.log("DOC ID:", doc.id);
        console.log("RAW DATA:", doc.data());
      });

      const normalizedSheets = snapshot.docs.map((doc) => {
        const data = doc.data();

        return {
          id: doc.id,
          ...data,
          bills: Array.isArray(data.bills) ? data.bills : [],
        };
      });

      normalizedSheets.sort(compareDedouanementSheetsByName);

      setSheets(normalizedSheets);
    });
    return () => unsub();
  }, []);
  useEffect(() => {
  const email = localStorage.getItem("seaboxxUserEmail");
  if (!email) return;

  const unsub = onSnapshot(collection(db, "users"), (snapshot) => {
    const found = snapshot.docs.find(
      (doc) => doc.data().email === email
    );

    if (found) {
      setUserData(found.data());
    }
  });

  return () => unsub();
}, []);

  useEffect(() => {
    console.log("SELECTED SHEET:", selectedSheet);
    console.log("BILLS:", selectedSheet?.bills);
  }, [selectedSheet]);

  const allGroupedBills = useMemo(
    () =>
      sheets.flatMap((sheet) =>
        computeGroupedBills(sheet.bills).map((b: any) => ({
          ...b,
          sheetName: sheet.name,
          sheetId: sheet.id,
        }))
      ),
    [sheets]
  );

  const tabFilteredBills = useMemo(() => {
    return allGroupedBills.filter((bill: any) => {
      const collected = billShowsCollected(bill, pickupDeliveries);
      const isDelivery = bill.deliveryStatus?.status === "allowed";

      if (filter === "unpaid")
        return (
          Number(bill.amount ?? 0) > 0 &&
          bill.paymentStatus?.status !== "paid"
        );
      if (filter === "completed") return collected;
      if (filter === "delivery") return isDelivery && !collected;
      if (filter === "active") return !isDelivery && !collected;
      return true;
    });
  }, [allGroupedBills, filter, pickupDeliveries]);

  const groupedBySheet = useMemo((): SheetBillGroup[] => {
    const acc: Record<string, SheetBillGroup> = {};
    for (const bill of tabFilteredBills) {
      const key = bill.sheetName;
      if (!acc[key]) {
        acc[key] = {
          name: bill.sheetName,
          sheetId: bill.sheetId,
          bills: [],
        };
      }
      acc[key].bills.push(bill);
    }
    return Object.values(acc);
  }, [tabFilteredBills]);

  useEffect(() => {
    if (!sheets.length) return;

    setSelectedSheet((prev: any) => {
      if (!prev) {
        if (groupedBySheet.length) {
          return (
            sheets.find((s) => s.id === groupedBySheet[0].sheetId) ?? sheets[0]
          );
        }
        return sheets[0];
      }

      const updated = sheets.find((s) => s.id === prev.id) ?? sheets[0];

      if (!groupedBySheet.length) return updated;

      const visible = new Set(groupedBySheet.map((g) => g.sheetId));
      if (!visible.has(updated.id)) {
        return (
          sheets.find((s) => s.id === groupedBySheet[0].sheetId) ?? updated
        );
      }

      return updated;
    });
  }, [sheets, groupedBySheet]);

const canEdit =
  userData?.role === "admin" || userData?.role === "editor";

const canCreate =
  userData?.role === "admin" ||
  userData?.role === "editor" ||
  userData?.role === "viewer";

  // =========================
  // GLOBAL DASHBOARD
  // =========================
  const allBills = sheets.flatMap((s) => s.bills || []);

  const totalUnpaid: number = sheets
    .flatMap((sheet) => computeGroupedBills(sheet.bills))
    .filter(
      (b: any) =>
        Number(b.amount ?? 0) > 0 && b.paymentStatus?.status !== "paid"
    )
    .reduce((sum: number, b: any) => sum + Number(b.amount ?? 0), 0);

// =========================
// GLOBAL RESULTS (grouped bills, same pool as tabs + search)
// =========================
const globalResults = tabFilteredBills.filter((bill: any) => {
  const matchesBill =
    !search ||
    String(bill.bill || "")
      .toLowerCase()
      .includes(search.toLowerCase());

  const matchesProduct =
    !productSearch ||
    (Array.isArray(bill.products) &&
      bill.products.some((p: any) =>
        String(p.product || "")
          .toLowerCase()
          .includes(productSearch.toLowerCase())
      ));

  return matchesBill && matchesProduct;
});

// =========================
// COUNTS
// =========================
const overdueCount = allBills.filter((b:any)=>{
  const info = getPaymentInfo(b.piReceived, b.paymentStatus);
  return info?.text?.includes("Overdue");
}).length;

const urgentCount = allBills.filter((b:any)=>{
  const info = getPaymentInfo(b.piReceived, b.paymentStatus);
  return info?.text?.includes("⚠");
}).length;

  const activeSheet = selectedSheet
    ? sheets.find((s: any) => s.id === selectedSheet.id)
    : null;

  const billsOnSelectedSheet = tabFilteredBills.filter(
    (b: any) => b.sheetId === selectedSheet?.id
  );

  const hasSearch = search && search.trim().length > 0;
  const hasProductSearch = productSearch && productSearch.trim().length > 0;

  const displayedBills =
    !hasSearch && !hasProductSearch
      ? billsOnSelectedSheet
      : billsOnSelectedSheet.filter((bill: any) => {
          const searchTrim = search.trim();
          const productSearchTrim = productSearch.trim();

          if (hasSearch && hasProductSearch) {
            const billMatch = String(bill.bill ?? "")
              .toLowerCase()
              .includes(searchTrim.toLowerCase());
            const productMatch =
              bill.products?.some((p: any) =>
                JSON.stringify(p).toLowerCase().includes(productSearchTrim.toLowerCase())
              ) ?? false;
            return billMatch || productMatch;
          }
          if (hasSearch) {
            return String(bill.bill ?? "")
              .toLowerCase()
              .includes(searchTrim.toLowerCase());
          }
          return (
            bill.products?.some((p: any) =>
              JSON.stringify(p).toLowerCase().includes(productSearchTrim.toLowerCase())
            ) ?? false
          );
        });

  // =========================
  // UPDATE BILL
  // =========================
const updateBillStatus = async (
  sheetId: any,
  targets: string[],
  field: string,
  value: any
) => {
  const matches = (b: any) => dedouanementBillRowMatchesTargets(b, targets);

  setSheets((prev: any[]) =>
    prev.map((sheet) => {
      if (sheet.id !== sheetId) return sheet;

      return {
        ...sheet,
        bills: sheet.bills.map((b: any) =>
          matches(b) ? { ...b, [field]: value } : b
        ),
      };
    })
  );

  setSelectedSheet((prev: any) => {
    if (!prev || prev.id !== sheetId) return prev;

    return {
      ...prev,
      bills: prev.bills.map((b: any) =>
        matches(b) ? { ...b, [field]: value } : b
      ),
    };
  });

  const sheet = sheets.find((s) => s.id === sheetId);
  if (!sheet) return;

  const updatedBills = sheet.bills.map((b: any) =>
    matches(b) ? { ...b, [field]: value } : b
  );

  await updateDoc(doc(db, "dedouanements", sheetId), {
    bills: updatedBills,
  });
};

  const reversePI = async (sheetId: string, billTargets: string[]) => {
    await updateBillStatus(sheetId, billTargets, "piReceived", null);
  };

  const reverseDraft = async (sheetId: string, billTargets: string[]) => {
    await updateBillStatus(sheetId, billTargets, "draftChecked", null);
  };

  const reverseDeliveryAllowedForTargets = async (
    sheetId: string,
    billTargets: string[]
  ) => {
    await updateBillStatus(sheetId, billTargets, "deliveryStatus", null);
    for (const tid of billTargets) {
      if (isLikelyUuid(tid)) {
        const qs = query(
          collection(db, "driversDeliveries"),
          where("sourceBillEntryIds", "array-contains", tid)
        );
        const snap = await getDocs(qs);
        for (const d of snap.docs) await deleteDoc(d.ref);
      } else {
        const s1 = await getDocs(
          query(
            collection(db, "driversDeliveries"),
            where("billNumber", "==", tid)
          )
        );
        for (const d of s1.docs) await deleteDoc(d.ref);
        const s2 = await getDocs(
          query(collection(db, "driversDeliveries"), where("bill", "==", tid))
        );
        for (const d of s2.docs) await deleteDoc(d.ref);
      }
    }
  };

  // =========================
  // DELETE PRODUCT
  // =========================
  const deleteProduct = async (bill:any,p:any)=>{
    if(!confirm("Delete this product?")) return;
    if (!selectedSheet?.id) return;

    const sheet = sheets.find(s=>s.id===selectedSheet.id);
    if (!sheet?.bills) return;

    const pid =
      p.billEntryId != null ? String(p.billEntryId).trim() : "";
    const updated = sheet.bills.filter((b: any) => {
      if (
        b.bill !== bill.bill ||
        b.product !== p.product ||
        b.vintage !== p.vintage
      ) {
        return true;
      }
      if (pid) return String(b.billEntryId ?? "").trim() !== pid;
      return false;
    });

    await updateDoc(doc(db,"dedouanements",selectedSheet.id),{
      bills: updated
    });
  };

  // =========================
  // UPLOAD
  // =========================
  const handleFileUpload = async (event:any)=>{
    const file = event.target.files[0];
    if(!file) return;

    const fileName = file.name.replace(".xlsx","");

    if(sheets.find(s => s.name === fileName)){
      alert("❌ This dedouanement already exists");
      return;
    }

    const reader = new FileReader();

    reader.onload = async (e:any)=>{
      const XLSX = await import("xlsx");
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data,{type:"array"});
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const json:any[] = XLSX.utils.sheet_to_json(sheet,{ header:1 });

      let currentBill = "";
      let currentEntryId = "";
      const parsed:any[] = [];

      json.forEach((row:any,index:number)=>{
        if(index===0) return;

        if (row[0]) {
          currentBill = String(row[0]).trim();
          currentEntryId =
            typeof crypto !== "undefined" &&
            typeof crypto.randomUUID === "function"
              ? crypto.randomUUID()
              : `${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`;
        }
        if(!currentBill) return;
        if(!row[1] && !row[5] && !row[6]) return;

        parsed.push({
          bill: currentBill,
          billEntryId: currentEntryId,
          product: row[1] || "",
          vintage: row[2] || "",
          litres: row[4] || "",
          boxes: Number(row[5] || 0),
          items: Number(row[6] || 0),
          draftChecked: null,
          piReceived: null,
          paymentStatus: null,
          deliveryStatus: null,
          amount: 0
        });
      });

      await addDoc(collection(db,"dedouanements"),{
        name: fileName,
        bills: parsed
      });

      setUploadMsg("✅ Dedouanement uploaded successfully");
      setTimeout(()=>setUploadMsg(""),3000);
    };

    reader.readAsArrayBuffer(file);
  };

  return (
  <div className="p-6">
    <h2 className="text-xl font-semibold mb-4">
      Customs Dedouanement
    </h2>

    {/* DASHBOARD */}
    <div className="bg-white p-4 rounded shadow mb-6">
      <div className="text-lg font-semibold">
        💰 Total Unpaid:
        <span className="text-red-600 ml-2">
          Rs {Number(totalUnpaid || 0).toLocaleString()}
        </span>
      </div>

      {overdueCount > 0 && (
        <div className="text-red-600 text-sm">
          ❌ {overdueCount} overdue bills
        </div>
      )}

      {urgentCount > 0 && (
        <div className="text-orange-500 text-sm">
          ⚠ {urgentCount} urgent bills
        </div>
      )}
    </div>

    {uploadMsg && (
      <div className="text-green-600 mb-4">
        {uploadMsg}
      </div>
    )}

      {/* FILTERS (bill-based) */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`px-3 py-1 rounded ${filter === "all" ? "bg-gray-700 text-white" : "bg-gray-300"}`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setFilter("unpaid")}
          className={`px-3 py-1 rounded ${filter === "unpaid" ? "bg-rose-600 text-white" : "bg-rose-200 text-rose-900"}`}
        >
          Unpaid
        </button>
        <button
          type="button"
          onClick={() => setFilter("active")}
          className={`px-3 py-1 rounded ${filter === "active" ? "bg-amber-600 text-white" : "bg-amber-200 text-amber-900"}`}
        >
          Active
        </button>
        <button
          type="button"
          onClick={() => setFilter("delivery")}
          className={`px-3 py-1 rounded ${filter === "delivery" ? "bg-orange-600 text-white" : "bg-orange-200 text-orange-900"}`}
        >
          Delivery Allowed
        </button>
        <button
          type="button"
          onClick={() => setFilter("completed")}
          className={`px-3 py-1 rounded ${filter === "completed" ? "bg-emerald-700 text-white" : "bg-emerald-200 text-emerald-900"}`}
        >
          Completed
        </button>
      </div>

      {/* SEARCH */}
      <input
        type="text"
        placeholder="Search bill..."
        className="mb-2 p-2 border rounded w-full"
        value={search}
       onChange={(e: any) => setSearch(e.target.value)}
      />

      <input
        type="text"
        placeholder="Search product globally..."
        className="mb-4 p-2 border rounded w-full"
        value={productSearch}
        onChange={(e)=>setProductSearch(e.target.value)}
      />

      {/* UPLOAD */}
      {canCreate && (
      <input type="file" accept=".xlsx" className="mb-6" onChange={handleFileUpload} />
      )}

      {/* LIST (grouped by sheet; tabs filter bills) */}
      {groupedBySheet.map((group) => {
  const grouped = group.bills;

  const unpaidGrouped = grouped.filter(
    (b: any) =>
      Number(b.amount ?? 0) > 0 && b.paymentStatus?.status !== "paid"
  );

  const unpaidCount = unpaidGrouped.length;

  const unpaidTotal = unpaidGrouped.reduce(
    (sum: number, b: any) => sum + Number(b.amount ?? 0),
    0
  );

  const hasNoDraft = grouped.some((b: any) => !b.draftChecked);
  const hasNoPI = grouped.some(
    (b: any) => b.draftChecked && !b.piReceived
  );

  let statusLabel = "All Paid";
  let statusColor = "text-emerald-700";

  if (hasNoDraft) {
    statusLabel = "Waiting for Draft";
    statusColor = "text-slate-600";
  } else if (hasNoPI) {
    statusLabel = "Waiting for PI";
    statusColor = "text-amber-800";
  } else if (unpaidGrouped.length > 0) {
    statusLabel = `Unpaid • ${unpaidCount} bills`;
    statusColor = "text-rose-800";
  }

  const allCollectedForSheet = grouped.every((b: any) =>
    billShowsCollected(b, pickupDeliveries)
  );

  const isSelected = selectedSheet?.id === group.sheetId;

  const billCount = grouped.length;
  const totalBoxes = grouped.reduce(
    (sum: number, b: any) =>
      sum +
      (b.products || []).reduce(
        (s: number, p: any) => s + (Number(p.boxes) || 0),
        0
      ),
    0
  );
  const totalItems = grouped.reduce(
    (sum: number, b: any) =>
      sum +
      (b.products || []).reduce(
        (s: number, p: any) => s + (Number(p.items) || 0),
        0
      ),
    0
  );

  let sheetCardClass =
    "rounded-xl border shadow-sm transition-all duration-200 cursor-pointer select-none overflow-hidden";
  let sheetAccentBar = "";
  let sheetHeaderBg = "";
  let statusPillClass = "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200/80";
  let unpaidChipClass =
    "bg-rose-100 text-rose-800 ring-1 ring-rose-200/80";

  if (unpaidGrouped.length > 0) {
    sheetAccentBar = "bg-rose-500";
    sheetHeaderBg = "bg-gradient-to-r from-rose-50 via-white to-white";
    statusPillClass = "bg-rose-100 text-rose-800 ring-1 ring-rose-200/80";
  } else if (allCollectedForSheet) {
    sheetAccentBar = "bg-emerald-500";
    sheetHeaderBg = "bg-gradient-to-r from-emerald-50 via-white to-white";
    statusPillClass = "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200/80";
  } else {
    sheetAccentBar = "bg-amber-400";
    sheetHeaderBg = "bg-gradient-to-r from-amber-50/90 via-white to-white";
    if (hasNoDraft) {
      statusPillClass = "bg-slate-100 text-slate-700 ring-1 ring-slate-200/80";
    } else if (hasNoPI) {
      statusPillClass = "bg-amber-100 text-amber-900 ring-1 ring-amber-200/80";
    } else {
      statusPillClass = "bg-amber-50 text-amber-900 ring-1 ring-amber-200/60";
    }
  }

  const sheetBorderTint =
    unpaidGrouped.length > 0
      ? "border-rose-200/90 hover:border-rose-300"
      : allCollectedForSheet
        ? "border-emerald-200/90 hover:border-emerald-300"
        : "border-amber-200/90 hover:border-amber-300";

  const selectedRing = isSelected
    ? "ring-2 ring-blue-500/70 ring-offset-2 ring-offset-gray-50 shadow-md"
    : "hover:shadow-md";

  return (
    <div
      key={group.sheetId}
      className={`mb-4 ${sheetCardClass} ${sheetBorderTint} ${selectedRing}`}
      onClick={() => {
        const full = sheets.find((s) => s.id === group.sheetId);
        if (full) setSelectedSheet(full);
      }}
      title="Select this dedouanement"
    >
      <div className={`h-1 w-full ${sheetAccentBar}`} aria-hidden />
      <div className={`px-4 py-3 ${sheetHeaderBg}`}>
        <div className="flex flex-wrap items-start justify-between gap-2 gap-y-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-gray-900 truncate">
                {group.name}
              </h3>
              {isSelected && (
                <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full ring-1 ring-blue-200/80">
                  Selected
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusPillClass}`}
              >
                {statusLabel}
              </span>
              {unpaidTotal > 0 && (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${unpaidChipClass}`}
                >
                  Unpaid Rs {unpaidTotal.toLocaleString()}
                </span>
              )}
            </div>
          </div>
        </div>
        <div
          className={`mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs ${statusColor}`}
        >
          <span className="text-gray-600">
            <span className="font-medium text-gray-800">{billCount}</span>{" "}
            {billCount === 1 ? "bill" : "bills"}
          </span>
          <span className="text-gray-500">
            📦{" "}
            <span className="font-medium text-gray-700">{totalBoxes}</span>{" "}
            boxes
          </span>
          <span className="text-gray-500">
            📋{" "}
            <span className="font-medium text-gray-700">{totalItems}</span>{" "}
            items
          </span>
          {allCollectedForSheet && (
            <span className="font-medium text-emerald-700">
              ✓ All collected
            </span>
          )}
        </div>
      </div>

      {selectedSheet?.id === group.sheetId && (
    <div className="border-t border-gray-100 bg-white/70 px-4 pb-4 pt-3">
    <>
    {(search || productSearch) ? (
      <div className="mt-1">
        <h3 className="font-semibold mb-3 text-gray-800">🔍 Global Results</h3>

        {globalResults.map((bill: any, i: number) => {
          const boxes = bill.products.reduce(
            (s: any, p: any) => s + (p.boxes || 0),
            0
          );
          const items = bill.products.reduce(
            (s: any, p: any) => s + (p.items || 0),
            0
          );

          return (
            <div
              key={`${bill.sheetId}-${billGroupStateKey(bill)}-${i}`}
              className={`border p-4 mb-4 rounded-lg shadow-sm ${
                bill.paymentStatus?.status === "paid"
                  ? "bg-green-50 border-green-300"
                  : Number(bill.amount ?? 0) > 0
                    ? "bg-red-50 border-red-300"
                    : "bg-yellow-50 border-yellow-300"
              }`}
            >
              <div className="font-bold text-lg mb-2 flex justify-between">
                <span>Bill: {bill.bill}</span>
              </div>

              <div className="text-xs text-gray-500 mb-2">
                Sheet: {bill.sheetName}
              </div>

              <div className="text-xs text-gray-600 mb-2">
                📦 Boxes: {boxes} | Items: {items}
              </div>

              <BillIssuesBlock bill={bill} />

              {/* ✅ DETAILS FIXED */}
              <div className="text-xs space-y-1 mb-2">
                <div>📅 Draft: {formatDate(bill.draftChecked)}</div>
                <div>📄 PI: {formatDate(bill.piReceived)}</div>
                <div>
                  💰 Paid: {bill.paymentStatus?.status === "paid"
                    ? formatDate(bill.paymentStatus.date)
                    : "❌ Not Paid"}
                </div>
                <div>
                  🚚 Delivery Allowed:{" "}
                  {bill.deliveryStatus?.status === "allowed"
                    ? formatDate(bill.deliveryStatus?.date)
                    : "—"}
                </div>
                <div>{collectedStatusText(bill)}</div>
              </div>

              <div className="mt-2">
                {bill.products.map((p: any, index: number) => (
                  <div key={index} className="text-sm">
                    • {p.product} ({p.vintage})
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    ) : selectedSheet && billsOnSelectedSheet.length > 0 && (
      <div className="mt-6">
        <h3>{activeSheet?.name ?? selectedSheet?.name}</h3>

        {displayedBills.map((bill: any) => {
            const billKey = billGroupStateKey(bill);
            const billTargets = resolveDedouanementBillUpdateTargets(bill);
            const boxes = bill.products.reduce(
              (s: any, p: any) => s + (p.boxes || 0),
              0
            );
            const items = bill.products.reduce(
              (s: any, p: any) => s + (p.items || 0),
              0
            );

            const paymentInfo = getPaymentInfo(
              bill.piReceived,
              bill.paymentStatus
            );

            return (
              <div
                key={`${bill.sheetId}-${billKey}`}
                className={`border p-4 mb-4 rounded-lg shadow-sm ${
                  bill.paymentStatus?.status === "paid"
                    ? "bg-green-50 border-green-300"
                    : Number(bill.amount ?? 0) > 0
                      ? "bg-red-50 border-red-300"
                      : "bg-yellow-50 border-yellow-300"
                }`}
              >
                <div className="font-bold text-lg mb-2 flex justify-between">
                  <span>Bill: {bill.bill}</span>
                </div>

                <div className="text-xs text-gray-600 mb-2">
                  📦 Boxes: {boxes} | Items: {items}
                </div>

                {paymentInfo && (
                  <div className={`text-xs mb-2 ${paymentInfo.color}`}>
                    {paymentInfo.text}
                  </div>
                )}

                <BillIssuesBlock bill={bill} />

                {/* KEEPING ALL YOUR LOGIC BELOW UNTOUCHED */}


            {/* AMOUNT INPUT */}
            {canEdit && bill.paymentStatus?.status !== "paid" && (
  <div className="mb-3 mt-2">
                <div className="text-xs text-gray-500 mb-1">
                  Amount
                </div>

                <input
                  type="text"
                  placeholder="Enter amount..."
                  className="border p-2 rounded w-48 bg-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  value={
                    amountInputs[billKey] ??
                    (bill.amount !== undefined
                      ? `Rs ${Number(bill.amount).toLocaleString()}`
                      : "")
                  }
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, "");
                    setAmountInputs((prev: any) => ({
                      ...prev,
                      [billKey]: `Rs ${Number(raw).toLocaleString()}`
                    }));
                  }}
                  onBlur={() => {
  const raw = (amountInputs[billKey] || "").replace(
    /[^0-9]/g,
    ""
  );
  updateBillStatus(
    selectedSheet?.id,
    billTargets,
    "amount",
    Number(raw)
  );
  setAmountInputs((prev: any) => {
    const copy = { ...prev };
    delete copy[billKey];
    return copy;
  });
}}
/>
</div>
)}

{/* SAVED AMOUNT */}
{Number(bill.amount ?? 0) > 0 && (
  <div className="text-sm font-semibold text-gray-700 mb-2">
    💰{" "}
    <span className="text-red-600 font-bold text-lg">
      Rs {Number(bill.amount).toLocaleString()}
    </span>
  </div>
)}

{/* PRODUCTS */}
<div className="mt-2">
{bill.products
  .filter((p: any) => p.product)
  .map((p: any, index: number) => (
    <div
      key={index}
      className="border-b py-2 text-sm flex justify-between"
    >
      <div>
        • {p.product} ({p.vintage}) {p.litres}
        <div className="text-xs text-gray-500">
          Boxes: {p.boxes} | Items: {p.items}
        </div>
      </div>
      {canEdit && bill.paymentStatus?.status !== "paid" && (
  <button
    className="text-red-500 text-xs ml-4"
    onClick={() => deleteProduct(bill, p)}
  >
    ❌
  </button>
)}
    </div>
  ))}
</div>

{/* BUTTONS (EDIT ONLY) */}
{canEdit && (
  <div className="mt-3">
  <>
    <button
      disabled={bill.draftChecked}
      className={`px-2 py-1 mr-2 ${
        bill.draftChecked ? "bg-gray-400" : "bg-blue-500 text-white"
      }`}
      onClick={() =>
        updateBillStatus(
          selectedSheet.id,
          billTargets,
          "draftChecked",
          new Date()
        )
      }
    >
      Draft
    </button>

    <button
      disabled={bill.piReceived}
      className={`px-2 py-1 mr-2 ${
        bill.piReceived ? "bg-gray-400" : "bg-yellow-400"
      }`}
      onClick={() =>
        updateBillStatus(
          selectedSheet.id,
          billTargets,
          "piReceived",
          new Date()
        )
      }
    >
      PI
    </button>

    {canEdit && bill.piReceived && (
      <button
        type="button"
        className="px-2 py-1 mr-2 bg-amber-800 text-white text-sm rounded"
        onClick={async () => {
          if (!confirm("Reverse PI for this bill entry?")) return;
          await reversePI(selectedSheet.id, billTargets);
        }}
      >
        Reverse PI
      </button>
    )}

    {canEdit && bill.draftChecked && (
      <button
        type="button"
        className="px-2 py-1 mr-2 bg-slate-700 text-white text-sm rounded"
        onClick={async () => {
          if (!confirm("Reverse Draft for this bill entry?")) return;
          await reverseDraft(selectedSheet.id, billTargets);
        }}
      >
        Reverse Draft
      </button>
    )}

    <button
      disabled={bill.paymentStatus?.status === "paid"}
      className={`px-2 py-1 mr-2 ${
        bill.paymentStatus?.status === "paid"
          ? "bg-gray-400"
          : "bg-green-600 text-white"
      }`}
      onClick={() =>
        updateBillStatus(
          selectedSheet.id,
          billTargets,
          "paymentStatus",
          { status: "paid", date: new Date() }
        )
      }
    >
      Paid
    </button>

    {bill.paymentStatus?.status === "paid" && (
      <button
        type="button"
        className="px-2 py-1 mr-2 bg-rose-800 text-white text-sm rounded"
        onClick={async () => {
          if (!confirm("Clear paid status for this bill entry?")) return;
          await updateBillStatus(
            selectedSheet.id,
            billTargets,
            "paymentStatus",
            null
          );
        }}
      >
        Reverse paid
      </button>
    )}

    <button
      disabled={bill.deliveryStatus?.status === "allowed"}
      className={`px-2 py-1 ${
        bill.deliveryStatus?.status === "allowed"
          ? "bg-gray-400"
          : "bg-orange-500 text-white"
      }`}
      onClick={async () => {
        const products = bill?.products;
        if (!Array.isArray(products) || products.length === 0) {
          alert(
            "Add at least one product to this bill before sending to drivers."
          );
          return;
        }
        await updateBillStatus(
          selectedSheet.id,
          billTargets,
          "deliveryStatus",
          { status: "allowed", date: new Date() }
        );
        await sendToDrivers(bill);
      }}
    >
      Delivery Allowed
    </button>
  </>
  </div>
)}

{hasRole(userData, ["logistics", "admin", "superadmin", "ops_manager"]) &&
  bill.deliveryStatus?.status === "allowed" && (
    <div className="mt-2">
      <button
        type="button"
        className="px-2 py-1 bg-slate-600 text-white text-sm rounded"
        onClick={async () => {
          if (
            !confirm(
              "Reverse delivery allowed? This clears the flag and removes linked driver pickup jobs for this bill entry."
            )
          ) {
            return;
          }
          try {
            await reverseDeliveryAllowedForTargets(selectedSheet.id, billTargets);
          } catch (e) {
            console.error(e);
            alert("Reverse failed.");
          }
        }}
      >
        Reverse delivery allowed
      </button>
    </div>
  )}

{/* STATUS (VISIBLE TO EVERYONE) */}
<div className="mt-2 space-y-1">
{bill.draftChecked && (
  <div className="text-xs text-gray-500">
    📅 Draft: {formatDate(bill.draftChecked)}
  </div>
)}

{bill.piReceived && (
  <div className="text-xs text-gray-500">
    📅 PI: {formatDate(bill.piReceived)}
  </div>
)}

{bill.paymentStatus?.status === "paid" && (
  <div className="text-xs text-gray-500">
    💰 Paid: {formatDate(bill.paymentStatus.date)}
  </div>
)}

{bill.deliveryStatus?.status === "allowed" && (
  <div className="text-xs text-gray-500">
    🚚 Delivered: {formatDate(bill.deliveryStatus.date)}
  </div>
)}

<div className="text-xs text-gray-600">
  {collectedStatusText(bill)}
</div>
</div>

            </div>
            );
          })}
      </div>
    )
    }
    </>
    </div>
    )}
    </div>
  );
})}
    </div>
  );
}
