import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import {
  serverTimestamp,
  arrayUnion,
  deleteField,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { canManageReturns, canUndoAction } from "../utils/userRole";
import { hasRole } from "../utils/permissions";
import {
  statusUndoFieldsBeforeTransition,
  undoAuditEntry,
} from "../utils/statusUndoFirestore";
import ImagePreviewModal from "./ImagePreviewModal";
import SendDocumentToClientRow from "./SendDocumentToClientRow";
import ReturnSendReportRow from "./ReturnSendReportRow";
import InlineSpinner from "./InlineSpinner";
import { normalizeFirestorePhotos } from "../utils/imageToDataUrl";
import { isLikelyImageSrc, logImagePreviewError } from "../utils/imagePreview";
import { msUntilSuccessFeedback } from "../utils/successFeedbackDelay";
import {
  GENERIC_TRY_AGAIN_MESSAGE,
  SUBMIT_ERROR_BUTTON_LOCK_MS,
} from "../utils/userFacingErrors";
import { compressPhotoFilesForSubmit } from "../utils/submitMedia";
import { uploadClientDocumentPdf } from "../utils/uploadClientDocumentPdf";
import { buildReturnReceiptPdfBlob } from "../utils/clientDocumentPdfBuilders";
import { formatFirestoreDateTime } from "../utils/formatFirestoreDisplay";
import {
  createReturnDocument,
  updateReturnDocument,
} from "../returns/services/returnWriteService";
function readOfflineReturnsRaw(): any[] {
  try {
    const raw = localStorage.getItem("offlineReturns");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function newOfflineLocalId(): string {
  return `offline-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

type Props = {
user: User;
role: string;
returnsList: any[];
usersList: any[];
driverSelectUsers: any[];
};

type Item = {
product: string;
quantity: number;
};

const RETURN_REASONS = [
"Damaged",
"Wrongly Delivered",
"Corked",
"Bar Code Error",
"Wrong Pricing",
"Wrongly Prepared"
];

export default function ReturnsTab({ user, role, returnsList, usersList, driverSelectUsers }: Props) {
  console.log("RETURNS ROLE:", role)
    const isDriver = role === "driver";
const isManager =
  canManageReturns(role) || hasRole({ role }, ["ops_manager"]);
const canApproveReturnActions = hasRole({ role }, ["ops_manager"]);
const showCreateReturnForm =
  isDriver || isManager || role === "viewer";


const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {

if(!e.target.files) return;

setPhotos([...photos, ...Array.from(e.target.files)]);

};
const getDriverName = (email?: string) => {
   

if(!email) return "Unknown";

const found = usersList.find(u => u.email === email);

if(found) return found.name;

return email;

};
const [clientName,setClientName]=useState("");
const [invoiceNumber,setInvoiceNumber]=useState("");
const [reason,setReason]=useState("");
const [newAssignments,setNewAssignments] = useState(0);
const [photos,setPhotos] = useState<File[]>([]);
const [previewSrc, setPreviewSrc] = useState<string | null>(null);

const closeImagePreview = () => {
  setPreviewSrc(null);
};

function openImagePreview(src: string) {
  if (!isLikelyImageSrc(src)) {
    logImagePreviewError("open", String(src ?? ""));
    return;
  }
  setPreviewSrc(src);
}

const draftPhotoUrls = useMemo(
  () => photos.map((f) => URL.createObjectURL(f)),
  [photos]
);

useEffect(() => {
  return () => {
    draftPhotoUrls.forEach((u) => URL.revokeObjectURL(u));
  };
}, [draftPhotoUrls]);

const [items,setItems]=useState<Item[]>([
{product:"",quantity:1}
]);

const [assignDriver,setAssignDriver] = useState("");
const [addressMap,setAddressMap] = useState<{[key:string]:string}>({});
const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
const [assignErrors, setAssignErrors] = useState<Record<string, boolean>>({});
const [offlineQueue, setOfflineQueue] = useState<any[]>(() =>
  readOfflineReturnsRaw()
);
const [isSubmittingReturn, setIsSubmittingReturn] = useState(false);
const [returnFormMessage, setReturnFormMessage] = useState<string | null>(null);
const [returnSubmitCooldown, setReturnSubmitCooldown] = useState(false);
const [returnSubmitError, setReturnSubmitError] = useState<string | null>(
  null
);
const [returnSubmitErrorLock, setReturnSubmitErrorLock] = useState(false);
const returnCooldownTimerRef = useRef<number | null>(null);
const returnSuccessTimerRef = useRef<number | null>(null);
const returnSubmitErrorLockTimerRef = useRef<number | null>(null);
const formBusy = isSubmittingReturn;

const startReturnSubmitCooldown = useCallback(() => {
  if (returnCooldownTimerRef.current != null) {
    window.clearTimeout(returnCooldownTimerRef.current);
  }
  setReturnSubmitCooldown(true);
  returnCooldownTimerRef.current = window.setTimeout(() => {
    setReturnSubmitCooldown(false);
    returnCooldownTimerRef.current = null;
  }, 5000);
}, []);

const startReturnSubmitErrorLock = useCallback(() => {
  if (returnSubmitErrorLockTimerRef.current != null) {
    window.clearTimeout(returnSubmitErrorLockTimerRef.current);
  }
  setReturnSubmitErrorLock(true);
  returnSubmitErrorLockTimerRef.current = window.setTimeout(() => {
    returnSubmitErrorLockTimerRef.current = null;
    setReturnSubmitErrorLock(false);
  }, SUBMIT_ERROR_BUTTON_LOCK_MS);
}, []);

useEffect(() => {
  return () => {
    if (returnCooldownTimerRef.current != null) {
      window.clearTimeout(returnCooldownTimerRef.current);
    }
    if (returnSuccessTimerRef.current != null) {
      window.clearTimeout(returnSuccessTimerRef.current);
    }
    if (returnSubmitErrorLockTimerRef.current != null) {
      window.clearTimeout(returnSubmitErrorLockTimerRef.current);
    }
  };
}, []);

const mergedReturnsList = useMemo(() => {
  const online = returnsList;
  const onlineReturnIds = new Set(
    online.map((r: any) => r.returnId).filter(Boolean)
  );
  const seenLocal = new Set<string>();
  const offlineRows: any[] = [];
  for (const r of offlineQueue) {
    const rid = r?.returnId;
    if (!rid || onlineReturnIds.has(rid) || seenLocal.has(rid)) continue;
    seenLocal.add(rid);
    offlineRows.push({
      ...r,
      id: `offline-${r.offlineLocalId ?? rid}`,
      _offlinePending: true,
    });
  }
  offlineRows.sort((a, b) => {
    const ta =
      a.createdAt instanceof Date
        ? a.createdAt.getTime()
        : typeof a.createdAt?.toDate === "function"
          ? a.createdAt.toDate().getTime()
          : 0;
    const tb =
      b.createdAt instanceof Date
        ? b.createdAt.getTime()
        : typeof b.createdAt?.toDate === "function"
          ? b.createdAt.toDate().getTime()
          : 0;
    return tb - ta;
  });
  return [...online, ...offlineRows];
}, [returnsList, offlineQueue]);


/* SIGNATURE PAD */

const clientSigRef = useRef<HTMLCanvasElement>(null);
const clientSigWrapRef = useRef<HTMLDivElement>(null);
const drawing = useRef(false);

useEffect(() => {
  if (!showCreateReturnForm) return;
  const wrap = clientSigWrapRef.current;
  const canvas = clientSigRef.current;
  if (!wrap || !canvas) return;
  const fit = () => {
    const w = Math.max(1, Math.floor(wrap.clientWidth));
    const h = Math.max(1, Math.floor(wrap.clientHeight));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(wrap);
  return () => ro.disconnect();
}, [showCreateReturnForm]);

useEffect(() => {
  if (!isSubmittingReturn) return;
  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    e.preventDefault();
    e.returnValue = "";
  };
  window.addEventListener("beforeunload", onBeforeUnload);
  return () => window.removeEventListener("beforeunload", onBeforeUnload);
}, [isSubmittingReturn]);

const startDrawing=(e:any)=>{
e.preventDefault();

drawing.current=true;

const canvas=clientSigRef.current;
if(!canvas) return;

const ctx = canvas.getContext("2d");
if (!ctx) return;

const rect = canvas.getBoundingClientRect();

const x=(e.touches?e.touches[0].clientX:e.clientX)-rect.left;
const y=(e.touches?e.touches[0].clientY:e.clientY)-rect.top;

ctx.strokeStyle = "#111827";
ctx.beginPath();
ctx.moveTo(x,y);
};

const draw=(e:any)=>{
if(!drawing.current) return;

const canvas=clientSigRef.current;
if(!canvas) return;

const ctx = canvas.getContext("2d");
if (!ctx) return;

const rect = canvas.getBoundingClientRect();

const x=(e.touches?e.touches[0].clientX:e.clientX)-rect.left;
const y=(e.touches?e.touches[0].clientY:e.clientY)-rect.top;

ctx.strokeStyle = "#111827";
ctx.lineWidth=2;
ctx.lineCap="round";

ctx.lineTo(x,y);
ctx.stroke();
};

const stopDrawing=()=>drawing.current=false;

function returnCanvasHasInk(canvas: HTMLCanvasElement): boolean {
  return canvas.toDataURL("image/png").length > 1400;
}

const clearSignature=()=>{
const canvas=clientSigRef.current;
if(!canvas) return;

const ctx=canvas.getContext("2d");
ctx?.clearRect(0,0,canvas.width,canvas.height);
};

/* PRODUCTS */

const updateItem=(index:number,field:keyof Item,value:any)=>{
const updated=[...items];
updated[index]={...updated[index],[field]:value};
setItems(updated);
};

const addItemRow=()=>{
setItems([...items,{product:"",quantity:1}]);
};
const removeItemRow = (index:number) => {

const updated = [...items];
updated.splice(index,1);

setItems(updated);

};
/* GPS */

const getLocation=()=>{
return new Promise<any>((resolve)=>{
navigator.geolocation.getCurrentPosition(
pos=>{
resolve({
lat:pos.coords.latitude,
lng:pos.coords.longitude
});
},
()=>resolve(null)
);
});
};
const saveOfflineReturn = (data: any) => {
  const withId = {
    ...data,
    offlineLocalId: data.offlineLocalId ?? newOfflineLocalId(),
  };
  setOfflineQueue((prev) => {
    const next = [...prev, withId];
    localStorage.setItem("offlineReturns", JSON.stringify(next));
    return next;
  });
};
/* CREATE RETURN */

const createReturn=async()=>{

const nextErrors: Record<string, boolean> = {};
if (!clientName.trim()) nextErrors.clientName = true;
if (!reason.trim()) nextErrors.reason = true;
const badItems = items.some((it) => !String(it.product || "").trim());
if (badItems) nextErrors.items = true;
const sigData = clientSigRef.current?.toDataURL("image/png") || "";
const hasSig = sigData.length >= 800;
if (isDriver) {
  if (!hasSig) nextErrors.signature = true;
} else if (!isManager) {
  if (!hasSig) nextErrors.signature = true;
}
setFieldErrors(nextErrors);
if (Object.keys(nextErrors).length > 0) return;
if (isSubmittingReturn) return;

setIsSubmittingReturn(true);
setReturnFormMessage(null);
setReturnSubmitError(null);
const opStart = Date.now();

try {
const location=await getLocation();

const photoPromise = (async () => {
  console.time("UPLOAD_PHOTOS");
  try {
    return await compressPhotoFilesForSubmit(photos);
  } finally {
    console.timeEnd("UPLOAD_PHOTOS");
  }
})();

const sigPromise = Promise.resolve().then(() => {
  console.time("UPLOAD_SIGNATURE");
  const r = clientSigRef.current?.toDataURL("image/png") || null;
  console.timeEnd("UPLOAD_SIGNATURE");
  return r;
});

const [photoBase64, clientSignature] = await Promise.all([
  photoPromise,
  sigPromise,
]);

const initialStatus = isDriver
  ? "new"
  : isManager
    ? hasSig
      ? "Collected"
      : "pending_assignment"
    : "new";

const returnData = {

returnId:`RET-${Date.now()}`,
clientName,
invoiceNumber:invoiceNumber||null,
reason,
items,
photos: photoBase64 ?? [],

status: initialStatus,

createdBy:user?.email ?? null,
createdAt:new Date(),

location: location ?? null,

clientSignature: clientSignature ?? null,

approvedBy:null,
approvedAt:null,

rejectedBy:null,
rejectedAt:null

};

try {
  console.log("Attempting Firestore save");
  console.time("FIRESTORE_WRITE");
  let docRef;
  try {
    docRef = await createReturnDocument(returnData);
  } finally {
    console.timeEnd("FIRESTORE_WRITE");
  }
  console.log("Saved ONLINE:", docRef.id);
  setPhotos([]);

  setClientName("");
  setInvoiceNumber("");
  setReason("");
  setItems([{ product: "", quantity: 1 }]);
  setFieldErrors({});

  clearSignature();

  const runDelayedSuccess = (message: string) => {
    const w = msUntilSuccessFeedback(opStart);
    if (w === 0) {
      setReturnFormMessage(message);
      startReturnSubmitCooldown();
      return;
    }
    if (returnSuccessTimerRef.current != null) {
      window.clearTimeout(returnSuccessTimerRef.current);
    }
    returnSuccessTimerRef.current = window.setTimeout(() => {
      returnSuccessTimerRef.current = null;
      setReturnFormMessage(message);
      startReturnSubmitCooldown();
      setIsSubmittingReturn(false);
    }, w);
  };
  runDelayedSuccess("Submitted successfully");
} catch (error: unknown) {
  const err = error as { code?: string; message?: string };
  const msg = String(err?.message ?? "").toLowerCase();
  const isNetworkError =
    err?.code === "unavailable" || msg.includes("network");
  if (isNetworkError) {
    saveOfflineReturn({ ...returnData, offlineLocalId: newOfflineLocalId() });
    setPhotos([]);

    setClientName("");
    setInvoiceNumber("");
    setReason("");
    setItems([{ product: "", quantity: 1 }]);
    setFieldErrors({});

    clearSignature();

    const runDelayedSuccess = (message: string) => {
      const w = msUntilSuccessFeedback(opStart);
      if (w === 0) {
        setReturnFormMessage(message);
        startReturnSubmitCooldown();
        return;
      }
      if (returnSuccessTimerRef.current != null) {
        window.clearTimeout(returnSuccessTimerRef.current);
      }
      returnSuccessTimerRef.current = window.setTimeout(() => {
        returnSuccessTimerRef.current = null;
        setReturnFormMessage(message);
        startReturnSubmitCooldown();
        setIsSubmittingReturn(false);
      }, w);
    };
    runDelayedSuccess(
      "Saved locally — will sync when you are back online."
    );
  } else {
    const fe = error as { code?: string; message?: string };
    console.error("[createReturn] addDoc firebase error", fe?.code, fe?.message, error);
    console.error("REAL ERROR:", error);
    setReturnFormMessage(null);
    setReturnSubmitError(GENERIC_TRY_AGAIN_MESSAGE);
    startReturnSubmitErrorLock();
  }
}

} finally {
  if (returnSuccessTimerRef.current === null) {
    setIsSubmittingReturn(false);
  }
}

};

/* MANAGER ACTION */

const assignDriverToReturn = async (r:any)=>{

if(!assignDriver) {
  setAssignErrors({ assignDriver: true });
  return;
}
setAssignErrors({});

const driverPool =
  driverSelectUsers.length > 0
    ? driverSelectUsers
    : usersList.filter(
        (u: any) => String(u?.role || "").toLowerCase().trim() === "driver"
      );
const driverUser = driverPool.find((u: any) => u.email === assignDriver);

const updateData: Record<string, unknown> = {
  assignedTo: assignDriver,
  assignDriverId: driverUser?.id ?? driverUser?.uid ?? null,
  status: "assigned",
};

if (assignDriver === user.email) {
  updateData.status = "Collected";
  updateData.collectedBy = user.email;
  updateData.collectedAt = serverTimestamp();
}

await updateReturnDocument(
  r.id,
  {
    ...statusUndoFieldsBeforeTransition(r.status, user.email),
    ...updateData,
  },
  {
    previous: { ...r },
    user: user?.email ?? null,
    kind: "assign",
  }
);

setAssignDriver("");

};

const markReturnAtWarehouse = async (r: any) => {
  if (r._offlinePending) return;
  await updateReturnDocument(
    r.id,
    {
      ...statusUndoFieldsBeforeTransition(r.status, user.email),
      status: "at_warehouse",
      atWarehouseAt: serverTimestamp(),
    },
    {
      previous: { ...r },
      user: user?.email ?? null,
      kind: "at_warehouse",
    }
  );
};

const approveReturn = async (r: any) => {
  if (!hasRole({ role }, ["ops_manager"])) {
    alert("You do not have permission to approve returns.");
    return;
  }
  await updateReturnDocument(
    r.id,
    {
      ...statusUndoFieldsBeforeTransition(r.status, user.email),
      status: "Closed – Approved",
      approvedBy: user.email,
      approvedAt: serverTimestamp(),
      decisionBy: user.email,
      decisionAt: serverTimestamp(),
    },
    {
      previous: { ...r },
      user: user?.email ?? null,
      kind: "approve",
    }
  );
};

const rejectReturn = async (r: any) => {
  if (!hasRole({ role }, ["ops_manager"])) {
    alert("You do not have permission to reject returns.");
    return;
  }
  await updateReturnDocument(
    r.id,
    {
      ...statusUndoFieldsBeforeTransition(r.status, user.email),
      status: "Closed – Rejected",
      rejectedBy: user.email,
      rejectedAt: serverTimestamp(),
      decisionBy: user.email,
      decisionAt: serverTimestamp(),
    },
    {
      previous: { ...r },
      user: user?.email ?? null,
      kind: "reject",
    }
  );
};

const undoReturnStatus = async (r: any) => {
  if (!canUndoAction(role ?? "", "general")) return;
  const prev = typeof r.statusUndoPrevious === "string" ? r.statusUndoPrevious.trim() : "";
  if (!prev) {
    alert("Nothing to undo.");
    return;
  }
  if (!confirm(`Revert return status from "${r.status}" to "${prev}"?`)) return;
  const cur = String(r.status ?? "");
  try {
    await updateReturnDocument(
      r.id,
      {
        status: prev,
        undoAuditLog: arrayUnion(undoAuditEntry(cur, prev, user.email)),
        statusUndoPrevious: deleteField(),
        statusUndoPreviousAt: deleteField(),
        statusUndoPreviousBy: deleteField(),
      },
      {
        previous: { ...r },
        user: user?.email ?? null,
        kind: "undo",
      }
    );
  } catch (e) {
    console.error(e);
    alert("Undo failed.");
  }
};

/* DATE FORMAT */



const formatDate = (t: unknown) =>
  formatFirestoreDateTime(t, { empty: "—" });
/* SYNC OFFLINE RETURNS */


const getAddress = async (lat:number,lng:number,id:string) => {

try{

const res = await fetch(
`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
);

const data = await res.json();

setAddressMap(prev => ({
...prev,
[id]: data.display_name
}));

}catch{
setAddressMap(prev => ({
...prev,
[id]: "Address unavailable"
}));
}

};

useEffect(() => {
  mergedReturnsList.forEach((r: any) => {
    if (r.location && r.id && !addressMap[r.id]) {
      void getAddress(r.location.lat, r.location.lng, r.id);
    }
  });
}, [mergedReturnsList]);

const downloadPDF = async (r: any) => {
  const pdfBlob = await buildReturnReceiptPdfBlob(r, usersList);
  try {
    await uploadClientDocumentPdf("returns", r.id, pdfBlob);
  } catch (e) {
    console.error("[downloadPDF] upload / Firestore update failed", e);
  }
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${r.returnId}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
};

const openReturnPdfInNewTab = async (r: any) => {
  try {
    const pdfBlob = await buildReturnReceiptPdfBlob(r, usersList);
    const url = URL.createObjectURL(pdfBlob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 120_000);
  } catch (e) {
    console.error(e);
    alert("Could not open PDF.");
  }
};

const submitDriverCollectionFor = async (r: any) => {
  if (r._offlinePending || !r?.id) return;
  const canvas = clientSigRef.current;
  if (!canvas || !returnCanvasHasInk(canvas)) {
    alert(
      "Draw the client signature in the Create Return section above, then try again."
    );
    return;
  }
  const sig = canvas.toDataURL("image/png");
  try {
    await updateReturnDocument(
      r.id,
      {
        ...statusUndoFieldsBeforeTransition(r.status, user.email),
        status: "Collected",
        clientSignature: sig,
        collectedBy: user.email,
        collectedAt: serverTimestamp(),
      },
      {
        previous: { ...r },
        user: user?.email ?? null,
        kind: "collect",
      }
    );
    clearSignature();
  } catch (e) {
    console.error(e);
    alert("Failed to save collection.");
  }
};
useEffect(() => {
  const refresh = () => setOfflineQueue(readOfflineReturnsRaw());
  window.addEventListener("seaboxx-offline-queues-updated", refresh);
  return () =>
    window.removeEventListener("seaboxx-offline-queues-updated", refresh);
}, []);
useEffect(() => {

  if(!isDriver) return;

  const assigned = returnsList.filter(
    (r: any) =>
      r.assignedTo === user.email &&
      (r.status === "assigned" || r.status === "Assigned")
  );

  setNewAssignments(assigned.length);

}, [returnsList]);
return(
<div className="w-full flex justify-center px-2 sm:px-4">
<div className="w-full max-w-5xl">

<ImagePreviewModal src={previewSrc} onClose={closeImagePreview} />

{isDriver && newAssignments > 0 && (
  <div className="bg-blue-100 text-blue-800 p-2 rounded mb-3 text-sm font-semibold">
    🔔 {newAssignments} New Return Assigned
  </div>
)}

{/* DRIVER CREATE */}

{showCreateReturnForm && (

<div className="w-full max-w-3xl mx-auto p-4 sm:p-6 rounded-2xl shadow mb-8 bg-white">

<h2 className="font-semibold mb-4">
{isDriver ? "Create Return" : "Create Warehouse Return"}
</h2>

<input
className={`border p-2 rounded w-full mb-3 disabled:opacity-50 ${fieldErrors.clientName ? "border-red-500 ring-1 ring-red-300" : ""}`}
placeholder="Client Name"
value={clientName}
disabled={formBusy}
onChange={e=>{ setClientName(e.target.value); setFieldErrors((p)=>({ ...p, clientName: false })); }}
/>

<input
className="border p-2 rounded w-full mb-3 disabled:opacity-50"
placeholder="Invoice"
value={invoiceNumber}
disabled={formBusy}
onChange={e=>setInvoiceNumber(e.target.value)}
/>

<select
className={`border p-2 rounded w-full mb-3 disabled:opacity-50 ${fieldErrors.reason ? "border-red-500 ring-1 ring-red-300" : ""}`}
value={reason}
disabled={formBusy}
onChange={e=>{ setReason(e.target.value); setFieldErrors((p)=>({ ...p, reason: false })); }}
>

<option value="">Select Reason</option>

{RETURN_REASONS.map(r=>(
<option key={r}>{r}</option>
))}

</select>

{items.map((item,index)=>(

<div key={index} className="flex flex-col sm:flex-row gap-2 w-full pr-2 mb-3 sm:items-center">

<input
className={`border p-2 rounded w-full disabled:opacity-50 ${fieldErrors.items ? "border-red-500 ring-1 ring-red-300" : ""}`}
placeholder="Product Name"
value={item.product}
disabled={formBusy}
onChange={e=>{ updateItem(index,"product",e.target.value); setFieldErrors((p)=>({ ...p, items: false })); }}
/>

<input
className="border p-2 rounded w-full sm:w-20 shrink-0 disabled:opacity-50"
type="number"
value={item.quantity}
disabled={formBusy}
onChange={e=>updateItem(index,"quantity",Number(e.target.value))}
/>

<button
type="button"
disabled={formBusy}
onClick={()=>removeItemRow(index)}
className="bg-red-500 text-white rounded w-full sm:w-auto px-3 py-2 text-center font-medium disabled:opacity-50"
>
X
</button>

</div>


))}

<button type="button" onClick={addItemRow} disabled={formBusy} className="text-blue-600 mb-4 disabled:opacity-50 disabled:cursor-not-allowed">
+ Add Product
</button>
<h3 className="font-semibold mb-2">Attach Photos (optional)</h3>

<label className={`bg-indigo-600 text-white px-4 py-2 rounded mb-4 inline-block ${formBusy ? "opacity-50 pointer-events-none cursor-not-allowed" : "cursor-pointer"}`}>
Take Photo
<input
type="file"
accept="image/*"
capture="environment"
disabled={formBusy}
onChange={handlePhoto}
className="hidden"
/>
</label>

{photos.length > 0 && (

<div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4 w-full max-w-full">

{photos.map((_,index)=>(

<div key={index} className="flex flex-col gap-1 min-w-0">

<img
src={draftPhotoUrls[index]}
className="w-full h-24 object-cover rounded cursor-pointer"
onClick={() => openImagePreview(draftPhotoUrls[index])}
alt=""
/>

<button
type="button"
disabled={formBusy}
onClick={()=>setPhotos(photos.filter((_,i)=>i!==index))}
className="bg-red-600 text-white text-xs px-2 py-1 rounded w-full sm:w-auto self-start disabled:opacity-50"
>
X
</button>

</div>

))}

</div>

)}
<p className="text-sm mb-1">Client Signature</p>

<div ref={clientSigWrapRef} className={`w-full max-w-full mb-2 h-[180px] sm:h-[220px] bg-gray-50 rounded-lg overflow-hidden ${fieldErrors.signature ? "ring-2 ring-red-500" : ""} ${formBusy ? "pointer-events-none opacity-60" : ""}`}
>
<canvas
ref={clientSigRef}
className="w-full h-full block border border-gray-200 bg-white touch-none"
style={{touchAction:"none"}}
onMouseDown={startDrawing}
onMouseMove={draw}
onMouseUp={stopDrawing}
onMouseLeave={stopDrawing}
onTouchStart={startDrawing}
onTouchMove={draw}
onTouchEnd={stopDrawing}
/>
</div>

<div className="flex flex-col sm:flex-row gap-2 w-full max-w-full">
<button
type="button"
disabled={formBusy}
onClick={clearSignature}
className="text-red-500 text-sm w-full sm:w-auto text-left sm:text-center disabled:opacity-50"
>
Clear Signature
</button>
</div>

<div className="mt-4 sticky bottom-0 z-10 bg-white p-2 sm:static sm:z-auto sm:bg-transparent sm:p-0 space-y-2">
{returnFormMessage && (
<div className="text-sm text-center text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2" role="status">
{returnFormMessage}
</div>
)}
{returnSubmitError && (
<div className="text-sm text-center text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2" role="alert">
{returnSubmitError}
</div>
)}
<button
type="button"
disabled={
  isSubmittingReturn ||
  returnSubmitCooldown ||
  returnSubmitErrorLock
}
onClick={() => void createReturn()}
className="bg-blue-600 text-white px-6 rounded-lg w-full sm:w-auto py-3 text-base font-medium disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
>
{isSubmittingReturn ? (
  <>
    <InlineSpinner />
    Submitting...
  </>
) : (
  "Submit Return"
)}
</button>
</div>

</div>

)}

{/* RETURNS LIST */}

<div className="w-full max-w-full min-w-0 overflow-x-hidden">
{mergedReturnsList.map((r:any) => {
  const returnPhotos = normalizeFirestorePhotos(r.photos);
  return (
<div key={r.id} className="w-full max-w-3xl mx-auto p-4 sm:p-6 rounded-2xl shadow mb-4 bg-white">

<div className="font-semibold">{r.returnId}</div>

{r._offlinePending && (
<div className="text-xs font-medium text-amber-800 bg-amber-100 inline-block px-2 py-0.5 rounded mb-1">
Pending sync
</div>
)}

<div>Status: {r.status}</div>

<div>Client: {r.clientName}</div>

<div>Created By: {getDriverName(r.createdBy)}</div>

<div>Created: {formatDate(r.createdAt)}</div>

<div>Approved: {formatDate(r.approvedAt)}</div>

<div>Rejected: {formatDate(r.rejectedAt)}</div>

{r.items?.map((i:any,index:number)=>(

<div key={index} className="text-sm">
{i.product} — Qty: {i.quantity}
</div>

))}

{r.clientSignature && (

<div className="mt-3">

<p className="text-sm font-semibold">Client Signature</p>

<img
src={r.clientSignature}
className="border max-w-full w-full h-auto cursor-pointer"
onClick={() => openImagePreview(String(r.clientSignature).trim())}
onError={() =>
  logImagePreviewError(
    "returns-signature",
    String(r.clientSignature).slice(0, 80)
  )
}
alt=""
/>

</div>

)}
{returnPhotos.length > 0 && (

<div className="mt-3">

<p className="text-sm font-semibold">Return Photos</p>

<div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2 w-full max-w-full">

{returnPhotos.map((photo: string, index: number) => (

<img
key={`${r.id}-ph-${index}`}
src={photo}
className="w-full h-24 object-cover rounded border cursor-pointer"
onClick={()=>openImagePreview(photo)}
onError={() => logImagePreviewError("returns-photo-grid", photo)}
alt=""
/>

))}

</div>

</div>

)}


{isManager && r.location && (

<div className="text-xs text-gray-500">

📍 {addressMap[r.id] || "Loading address..."}

<div className="mt-1">

<button
className="text-blue-600 underline text-xs"
onClick={() => window.open(
`https://www.google.com/maps?q=${r.location.lat},${r.location.lng}`,
"_blank"
)}
>
Open in Google Maps
</button>

</div>

</div>

)}



{/* ASSIGN DRIVER */}

{isManager &&
  !r._offlinePending &&
  ["new", "Pending", "pending_assignment"].includes(r.status) && (

<div className="mt-3 flex flex-col gap-2 w-full max-w-full min-w-0">
<div className="flex flex-col sm:flex-row gap-2 w-full max-w-full min-w-0">

<select
className={`border p-2 rounded w-full sm:flex-1 min-w-0 ${assignErrors.assignDriver ? "border-red-500 ring-1 ring-red-300" : ""}`}
value={assignDriver}
onChange={(e)=>{ setAssignDriver(e.target.value); setAssignErrors({}); }}
>

<option value="">Select Driver</option>

{(driverSelectUsers.length > 0 ? driverSelectUsers : usersList.filter((u:any)=> String(u?.role||"").toLowerCase().trim() === "driver")).map((u:any)=>(
<option key={u.email} value={u.email}>
{u.name}
</option>
))}

</select>

<button
type="button"
onClick={()=>assignDriverToReturn(r)}
className="bg-indigo-600 text-white px-4 py-2 rounded w-full sm:w-auto shrink-0"
>
Assign Driver
</button>
</div>

</div>

)}

{isManager &&
  !r._offlinePending &&
  r.status === "Collected" &&
  !r.assignedTo && (
    <button
      type="button"
      onClick={() => void markReturnAtWarehouse(r)}
      className="mt-3 w-full sm:w-auto px-4 py-2 rounded border border-slate-300 bg-slate-50 text-slate-800 text-sm font-medium hover:bg-slate-100"
    >
      Mark as &quot;At Warehouse&quot;
    </button>
  )}

{/* DRIVER CONFIRM COLLECTION */}

{isDriver &&
  (r.status === "assigned" || r.status === "Assigned") &&
  r.assignedTo === user.email &&
  !r._offlinePending && (
    <div className="mt-3 flex flex-col sm:flex-row gap-2 w-full max-w-full">
      <button
        type="button"
        onClick={() => void openReturnPdfInNewTab(r)}
        className="bg-slate-700 text-white px-4 py-2 rounded w-full sm:w-auto"
      >
        Open PDF
      </button>
      <button
        type="button"
        onClick={() => void submitDriverCollectionFor(r)}
        className="bg-blue-600 text-white px-4 py-2 rounded w-full sm:w-auto"
      >
        Submit collection (signature above)
      </button>
    </div>
)}

{/* OPS APPROVE / REJECT (at warehouse or after driver collection) */}

{canApproveReturnActions &&
  !r._offlinePending &&
  (r.status === "at_warehouse" ||
    (r.status === "Collected" && r.assignedTo)) && (
    <div className="mt-3 flex flex-col sm:flex-row gap-2 w-full max-w-full">
      <button
        type="button"
        onClick={() => approveReturn(r)}
        className="bg-green-600 text-white px-4 py-2 rounded w-full sm:w-auto"
      >
        Approve
      </button>
      <button
        type="button"
        onClick={() => rejectReturn(r)}
        className="bg-red-600 text-white px-4 py-2 rounded w-full sm:w-auto"
      >
        Reject
      </button>
    </div>
  )}

{canUndoAction(role ?? "", "general") &&
  typeof r.statusUndoPrevious === "string" &&
  r.statusUndoPrevious.trim() !== "" &&
  !r._offlinePending && (
    <button
      type="button"
      onClick={() => void undoReturnStatus(r)}
      className="mt-2 w-full sm:w-auto px-3 py-1.5 text-sm rounded-md border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
    >
      Undo last status change
    </button>
  )}

{(r.status === "Closed – Approved" || r.status === "Closed – Rejected") && (
  <div className="mt-3 space-y-2">
    <button
      type="button"
      onClick={() => void downloadPDF(r)}
      className="bg-gray-800 text-white px-4 py-2 rounded w-full sm:w-auto"
    >
      Download PDF
    </button>
    <SendDocumentToClientRow
      docId={r.id}
      collection="returns"
      docData={r}
      usersList={usersList}
    />
    <ReturnSendReportRow docId={r.id} docData={r} />
  </div>
)}

</div>

);
})}
</div>

</div>
</div>
);
}
