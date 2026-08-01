import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import type { User } from "firebase/auth";
import { canManageReturns } from "../utils/userRole";
import { hasRole } from "../utils/permissions";
import ImagePreviewModal from "./ImagePreviewModal";
import SendDocumentToClientRow from "./SendDocumentToClientRow";
import InlineSpinner from "./InlineSpinner";
import { normalizeFirestorePhotos } from "../utils/imageToDataUrl";
import { isLikelyImageSrc, logImagePreviewError } from "../utils/imagePreview";
import { syncOfflinePaymentsQueueToFirestore } from "../utils/offlineQueueSync";
import { msUntilSuccessFeedback } from "../utils/successFeedbackDelay";
import {
  GENERIC_TRY_AGAIN_MESSAGE,
  SUBMIT_ERROR_BUTTON_LOCK_MS,
} from "../utils/userFacingErrors";
import { compressPhotoFilesForSubmit } from "../utils/submitMedia";
import { uploadClientDocumentPdf } from "../utils/uploadClientDocumentPdf";
import { buildPaymentReceiptPdfBlob } from "../utils/clientDocumentPdfBuilders";
import { formatFirestoreDateTime } from "../utils/formatFirestoreDisplay";
import {
  approvePaymentDocument,
  assignDriverToPaymentDocument,
  createPaymentDocument,
  markPaymentCollectedDocument,
  rejectPaymentDocument,
} from "../payments/services/paymentWriteService";

const OFFLINE_PAYMENTS_KEY = "offlinePayments";

function readOfflinePaymentsRaw(): any[] {
  try {
    const raw = localStorage.getItem(OFFLINE_PAYMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function newOfflinePaymentLocalId(): string {
  return `offline-pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

type Props = {
user: User;
role: string;
paymentsList: any[];
usersList: any[];
driverSelectUsers: any[];
};

type Invoice = {
number: string;
};

export default function PaymentsTab({
  user,
  role,
  paymentsList,
  usersList,
  driverSelectUsers,
}: Props) {
  console.log("PAYMENTS ROLE:", role);

const canCreatePayment =
  role === "driver" ||
  canManageReturns(role) ||
  role === "accountant" ||
  role === "viewer";
const canActOnPayments = hasRole({ role }, ["accountant"]);
const isManager =
  canManageReturns(role) || hasRole({ role }, ["ops_manager"]);
const isDriver = hasRole({ role }, ["driver"]);
/* FORM STATES */
const getDriverName = (email?: string) => {

if(!email) return "Unknown";

const found = usersList.find(u => u.email === email);

if(found) return found.name;

return email;

};
const [clientName,setClientName]=useState("");
const [paymentType,setPaymentType]=useState("");
const [amount,setAmount]=useState("");
const [chequeNumber,setChequeNumber]=useState("");

const [invoices,setInvoices]=useState<Invoice[]>([
{number:""}
]);

const [photos,setPhotos]=useState<File[]>([]);
const [previewSrc, setPreviewSrc] = useState<string | null>(null);
const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
const [assignDriver, setAssignDriver] = useState("");
const [assignErrors, setAssignErrors] = useState<Record<string, boolean>>({});
const [offlinePaymentQueue, setOfflinePaymentQueue] = useState<any[]>(() =>
  readOfflinePaymentsRaw()
);
const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
const [paymentFormMessage, setPaymentFormMessage] = useState<string | null>(
  null
);
const [paymentSubmitCooldown, setPaymentSubmitCooldown] = useState(false);
const [paymentSubmitError, setPaymentSubmitError] = useState<string | null>(
  null
);
const [paymentSubmitErrorLock, setPaymentSubmitErrorLock] = useState(false);
const paymentCooldownTimerRef = useRef<number | null>(null);
const paymentSuccessTimerRef = useRef<number | null>(null);
const paymentSubmitErrorLockTimerRef = useRef<number | null>(null);

const startPaymentSubmitCooldown = useCallback(() => {
  if (paymentCooldownTimerRef.current != null) {
    window.clearTimeout(paymentCooldownTimerRef.current);
  }
  setPaymentSubmitCooldown(true);
  paymentCooldownTimerRef.current = window.setTimeout(() => {
    setPaymentSubmitCooldown(false);
    paymentCooldownTimerRef.current = null;
  }, 5000);
}, []);

const startPaymentSubmitErrorLock = useCallback(() => {
  if (paymentSubmitErrorLockTimerRef.current != null) {
    window.clearTimeout(paymentSubmitErrorLockTimerRef.current);
  }
  setPaymentSubmitErrorLock(true);
  paymentSubmitErrorLockTimerRef.current = window.setTimeout(() => {
    paymentSubmitErrorLockTimerRef.current = null;
    setPaymentSubmitErrorLock(false);
  }, SUBMIT_ERROR_BUTTON_LOCK_MS);
}, []);

useEffect(() => {
  return () => {
    if (paymentCooldownTimerRef.current != null) {
      window.clearTimeout(paymentCooldownTimerRef.current);
    }
    if (paymentSuccessTimerRef.current != null) {
      window.clearTimeout(paymentSuccessTimerRef.current);
    }
  };
}, []);
const formBusy = isSubmittingPayment;

const mergedPaymentsList = useMemo(() => {
  const online = paymentsList;
  const onlineIds = new Set(
    online.map((p: any) => p.paymentId).filter(Boolean)
  );
  const seen = new Set<string>();
  const offlineRows: any[] = [];
  for (const p of offlinePaymentQueue) {
    const pid = p?.paymentId;
    if (!pid || onlineIds.has(pid) || seen.has(pid)) continue;
    seen.add(pid);
    offlineRows.push({
      ...p,
      id: `offline-${p.offlineLocalId ?? pid}`,
      _offlinePending: true,
    });
  }
  return [...online, ...offlineRows];
}, [paymentsList, offlinePaymentQueue]);

const saveOfflinePayment = (data: any) => {
  const withId = {
    ...data,
    offlineLocalId: data.offlineLocalId ?? newOfflinePaymentLocalId(),
  };
  setOfflinePaymentQueue((prev) => {
    const next = [...prev, withId];
    localStorage.setItem(OFFLINE_PAYMENTS_KEY, JSON.stringify(next));
    return next;
  });
};

useEffect(() => {
  const refresh = () => setOfflinePaymentQueue(readOfflinePaymentsRaw());
  window.addEventListener("seaboxx-offline-queues-updated", refresh);
  return () =>
    window.removeEventListener("seaboxx-offline-queues-updated", refresh);
}, []);

useEffect(() => {
  if (!isSubmittingPayment) return;
  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    e.preventDefault();
    e.returnValue = "";
  };
  window.addEventListener("beforeunload", onBeforeUnload);
  return () => window.removeEventListener("beforeunload", onBeforeUnload);
}, [isSubmittingPayment]);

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

/* SIGNATURES */

const clientSigRef = useRef<HTMLCanvasElement>(null);
const driverSigRef = useRef<HTMLCanvasElement>(null);
const clientSigWrapRef = useRef<HTMLDivElement>(null);
const driverSigWrapRef = useRef<HTMLDivElement>(null);
const drawing = useRef(false);

useEffect(() => {
  if (!canCreatePayment) return;
  const fit = (wrap: HTMLDivElement | null, canvas: HTMLCanvasElement | null) => {
    if (!wrap || !canvas) return;
    const w = Math.max(1, Math.floor(wrap.clientWidth));
    const h = Math.max(1, Math.floor(wrap.clientHeight));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  const ro = new ResizeObserver(() => {
    fit(clientSigWrapRef.current, clientSigRef.current);
    fit(driverSigWrapRef.current, driverSigRef.current);
  });
  const w1 = clientSigWrapRef.current;
  const w2 = driverSigWrapRef.current;
  if (w1) ro.observe(w1);
  if (w2) ro.observe(w2);
  fit(w1, clientSigRef.current);
  fit(w2, driverSigRef.current);
  return () => ro.disconnect();
}, [canCreatePayment]);

const startDrawing=(e:any,ref:any)=>{
e.preventDefault();

drawing.current=true;

const canvas=ref.current;
if(!canvas) return;

const ctx=canvas.getContext("2d");
if(!ctx) return;

const rect=canvas.getBoundingClientRect();

const x=(e.touches?e.touches[0].clientX:e.clientX)-rect.left;
const y=(e.touches?e.touches[0].clientY:e.clientY)-rect.top;

ctx.strokeStyle = "#111827";
ctx.beginPath();
ctx.moveTo(x,y);
};

const draw=(e:any,ref:any)=>{
if(!drawing.current) return;

const canvas=ref.current;
if(!canvas) return;

const ctx=canvas.getContext("2d");
if(!ctx) return;

const rect=canvas.getBoundingClientRect();

const x=(e.touches?e.touches[0].clientX:e.clientX)-rect.left;
const y=(e.touches?e.touches[0].clientY:e.clientY)-rect.top;

ctx.strokeStyle = "#111827";
ctx.lineWidth=2;
ctx.lineCap="round";

ctx.lineTo(x,y);
ctx.stroke();
};

const stopDrawing=()=>drawing.current=false;

const clearCanvas=(ref:any)=>{
const canvas=ref.current;
if(!canvas) return;

const ctx=canvas.getContext("2d");
ctx?.clearRect(0,0,canvas.width,canvas.height);
};

function paymentCanvasHasInk(canvas: HTMLCanvasElement): boolean {
  return canvas.toDataURL("image/png").length > 1400;
}

/* INVOICES */

const updateInvoice=(index:number,value:string)=>{
const updated=[...invoices];
updated[index].number=value;
setInvoices(updated);
};

const addInvoiceRow=()=>{
setInvoices([...invoices,{number:""}]);
};

/* PHOTO */

const handlePhoto = (e:any) => {
if(!e.target.files) return;

setPhotos([...photos, ...(Array.from(e.target.files) as File[])]);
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

/* CREATE PAYMENT */

const createPayment=async()=>{

const next: Record<string, boolean> = {};
if (!clientName.trim()) next.clientName = true;
if (!paymentType.trim()) next.paymentType = true;
if (!String(amount).trim()) next.amount = true;
if (paymentType === "Cheque" && !String(chequeNumber).trim()) next.chequeNumber = true;
const cSig = clientSigRef.current?.toDataURL("image/png") || "";
const dSig = driverSigRef.current?.toDataURL("image/png") || "";
const hasClientSig = cSig.length >= 800;
const hasDriverSig = dSig.length >= 800;
if (isDriver || !isManager) {
  if (!hasClientSig) next.clientSignature = true;
  if (!hasDriverSig) next.driverSignature = true;
} else if (isManager) {
  if (hasClientSig && !hasDriverSig) next.driverSignature = true;
  if (!hasClientSig && hasDriverSig) next.clientSignature = true;
}
setFieldErrors(next);
if (Object.keys(next).length > 0) return;
if (isSubmittingPayment) return;

setIsSubmittingPayment(true);
setPaymentFormMessage(null);
setPaymentSubmitError(null);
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
  const r = {
    clientSignature: clientSigRef.current?.toDataURL("image/png") || null,
    driverSignature: driverSigRef.current?.toDataURL("image/png") || null,
  };
  console.timeEnd("UPLOAD_SIGNATURE");
  return r;
});

const [photoBase64, sigBlock] = await Promise.all([photoPromise, sigPromise]);

const paymentStatusValue =
  isManager && !(hasClientSig && hasDriverSig)
    ? "pending_assignment"
    : "Collected";

const paymentPayload = {
  paymentId: `PAY-${Date.now()}`,
  clientName,
  paymentType,
  amount,
  chequeNumber: chequeNumber || null,
  invoices,
  createdBy: user?.email ?? null,
  location: location ?? null,
  clientSignature: hasClientSig ? sigBlock.clientSignature ?? null : null,
  driverSignature: hasDriverSig ? sigBlock.driverSignature ?? null : null,
  photos: photoBase64 ?? [],
  status: paymentStatusValue,
  approvedBy: null,
  approvedAt: null,
  rejectedBy: null,
  rejectedAt: null,
};

try {
  console.log("Attempting Firestore save");
  console.time("FIRESTORE_WRITE");
  let docRef;
  try {
    docRef = await createPaymentDocument(paymentPayload);
  } finally {
    console.timeEnd("FIRESTORE_WRITE");
  }
  console.log("Saved ONLINE:", docRef.id);

  setClientName("");
  setPaymentType("");
  setAmount("");
  setChequeNumber("");
  setInvoices([{ number: "" }]);
  setFieldErrors({});

  clearCanvas(clientSigRef);
  clearCanvas(driverSigRef);
  setPhotos([]);

  const runDelayedSuccess = (message: string) => {
    const w = msUntilSuccessFeedback(opStart);
    if (w === 0) {
      setPaymentFormMessage(message);
      startPaymentSubmitCooldown();
      return;
    }
    if (paymentSuccessTimerRef.current != null) {
      window.clearTimeout(paymentSuccessTimerRef.current);
    }
    paymentSuccessTimerRef.current = window.setTimeout(() => {
      paymentSuccessTimerRef.current = null;
      setPaymentFormMessage(message);
      startPaymentSubmitCooldown();
      setIsSubmittingPayment(false);
    }, w);
  };
  runDelayedSuccess("Submitted successfully");
} catch (error: unknown) {
  const err = error as { code?: string; message?: string };
  const msg = String(err?.message ?? "").toLowerCase();
  const isNetworkError =
    err?.code === "unavailable" || msg.includes("network");
  if (isNetworkError) {
    saveOfflinePayment({
      ...paymentPayload,
      offlineLocalId: newOfflinePaymentLocalId(),
    });

    setClientName("");
    setPaymentType("");
    setAmount("");
    setChequeNumber("");
    setInvoices([{ number: "" }]);
    setFieldErrors({});

    clearCanvas(clientSigRef);
    clearCanvas(driverSigRef);
    setPhotos([]);

    const runDelayedSuccess = (message: string) => {
      const w = msUntilSuccessFeedback(opStart);
      if (w === 0) {
        setPaymentFormMessage(message);
        startPaymentSubmitCooldown();
        return;
      }
      if (paymentSuccessTimerRef.current != null) {
        window.clearTimeout(paymentSuccessTimerRef.current);
      }
      paymentSuccessTimerRef.current = window.setTimeout(() => {
        paymentSuccessTimerRef.current = null;
        setPaymentFormMessage(message);
        startPaymentSubmitCooldown();
        setIsSubmittingPayment(false);
      }, w);
    };
    runDelayedSuccess(
      "Saved locally — will sync when you are back online."
    );
  } else {
    const fe = error as { code?: string; message?: string };
    console.error("[createPayment] addDoc firebase error", fe?.code, fe?.message, error);
    console.error("REAL ERROR:", error);
    setPaymentFormMessage(null);
    setPaymentSubmitError(GENERIC_TRY_AGAIN_MESSAGE);
    startPaymentSubmitErrorLock();
  }
}

} finally {
  if (paymentSuccessTimerRef.current === null) {
    setIsSubmittingPayment(false);
  }
}

};

/* ACCOUNTANT ACTION */

const approvePayment=async(p:any)=>{
if (!hasRole({ role }, ["accountant"])) {
alert("You do not have permission to approve payments.");
return;
}
await approvePaymentDocument({
  id: p.id,
  paymentId: p.paymentId ?? null,
  clientName: p.clientName ?? null,
  paymentType: p.paymentType ?? null,
  amount: typeof p.amount === "number" ? p.amount : null,
  chequeNumber: p.chequeNumber ?? null,
  approvedBy: user.email || "accountant",
});

};

const rejectPayment=async(p:any)=>{
if (!hasRole({ role }, ["accountant"])) {
alert("You do not have permission to reject payments.");
return;
}
await rejectPaymentDocument({
  id: p.id,
  paymentId: p.paymentId ?? null,
  clientName: p.clientName ?? null,
  paymentType: p.paymentType ?? null,
  chequeNumber: p.chequeNumber ?? null,
  rejectedBy: user.email || "accountant",
});

};

/* PDF */

const downloadPDF = async (p: any) => {
  const pdfBlob = await buildPaymentReceiptPdfBlob(p, usersList);
  try {
    await uploadClientDocumentPdf("payments", p.id, pdfBlob);
  } catch (e) {
    console.error("[downloadPDF] upload / Firestore update failed", e);
  }
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${p.paymentId}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
};

const openPaymentPdfInNewTab = async (p: any) => {
  try {
    const pdfBlob = await buildPaymentReceiptPdfBlob(p, usersList);
    const url = URL.createObjectURL(pdfBlob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 120_000);
  } catch (e) {
    console.error(e);
    alert("Could not open PDF.");
  }
};

const assignDriverToPayment = async (p: any) => {
  if (!assignDriver) {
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
  await assignDriverToPaymentDocument({
    id: p.id,
    paymentId: p.paymentId ?? null,
    clientName: p.clientName ?? null,
    assignedTo: assignDriver,
    assignDriverId: driverUser?.id ?? driverUser?.uid ?? null,
    user: user?.email ?? null,
  });
  setAssignDriver("");
};

const submitDriverPaymentCollectionFor = async (p: any) => {
  if (p._offlinePending || !p?.id) return;
  const c = clientSigRef.current;
  const d = driverSigRef.current;
  if (
    !c ||
    !d ||
    !paymentCanvasHasInk(c) ||
    !paymentCanvasHasInk(d)
  ) {
    alert(
      "Draw both the client and driver signatures in the form above, then try again."
    );
    return;
  }
  try {
    await markPaymentCollectedDocument({
      id: p.id,
      paymentId: p.paymentId ?? null,
      clientName: p.clientName ?? null,
      clientSignature: c.toDataURL("image/png"),
      driverSignature: d.toDataURL("image/png"),
      collectedBy: user.email || "driver",
    });
    clearCanvas(clientSigRef);
    clearCanvas(driverSigRef);
  } catch (e) {
    console.error(e);
    alert("Failed to save collection.");
  }
};

/* DATE */

const formatDate = (t: unknown) =>
  formatFirestoreDateTime(t, { empty: "—" });

return(

<div className="w-full flex justify-center px-2 sm:px-4">
<div className="w-full max-w-5xl">

<ImagePreviewModal src={previewSrc} onClose={closeImagePreview} />

{/* DRIVER FORM */}

{canCreatePayment && (

<div className="w-full max-w-3xl mx-auto bg-white p-3 sm:p-6 rounded-2xl shadow mb-8">

<h2 className="font-semibold mb-4">
Create Payment
</h2>

<input
className={`border p-2 rounded w-full mb-3 disabled:opacity-50 ${fieldErrors.clientName ? "border-red-500 ring-1 ring-red-300" : ""}`}
placeholder="Client Name"
value={clientName}
disabled={formBusy}
onChange={e=>{ setClientName(e.target.value); setFieldErrors((p)=>({ ...p, clientName: false })); }}
/>

<select
className={`border p-2 rounded w-full mb-3 disabled:opacity-50 ${fieldErrors.paymentType ? "border-red-500 ring-1 ring-red-300" : ""}`}
value={paymentType}
disabled={formBusy}
onChange={e=>{ setPaymentType(e.target.value); setFieldErrors((p)=>({ ...p, paymentType: false })); }}
>

<option value="">Payment Type</option>
<option>Cash</option>
<option>Cheque</option>

</select>

<input
className={`border p-2 rounded w-full mb-3 disabled:opacity-50 ${fieldErrors.amount ? "border-red-500 ring-1 ring-red-300" : ""}`}
placeholder="Amount"
value={amount}
disabled={formBusy}
onChange={e=>{ setAmount(e.target.value); setFieldErrors((p)=>({ ...p, amount: false })); }}
/>

{paymentType==="Cheque" && (

<input
className={`border p-2 rounded w-full mb-3 disabled:opacity-50 ${fieldErrors.chequeNumber ? "border-red-500 ring-1 ring-red-300" : ""}`}
placeholder="Cheque Number"
value={chequeNumber}
disabled={formBusy}
onChange={e=>{ setChequeNumber(e.target.value); setFieldErrors((p)=>({ ...p, chequeNumber: false })); }}
/>

)}

<h3 className="font-semibold mb-2">Invoices</h3>

{invoices.map((inv,index)=>(

<input
key={index}
className="border p-2 rounded w-full mb-2 disabled:opacity-50"
placeholder="Invoice Number"
value={inv.number}
disabled={formBusy}
onChange={e=>updateInvoice(index,e.target.value)}
/>

))}

<button
type="button"
onClick={addInvoiceRow}
disabled={formBusy}
className="text-blue-600 mb-4 disabled:opacity-50 disabled:cursor-not-allowed"
>
+ Add Invoice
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

<div ref={clientSigWrapRef} className={`w-full max-w-full mb-2 h-[180px] sm:h-[220px] bg-gray-50 rounded-lg overflow-hidden ${fieldErrors.clientSignature ? "ring-2 ring-red-500" : ""} ${formBusy ? "pointer-events-none opacity-60" : ""}`}>
<canvas
ref={clientSigRef}
className="w-full h-full block border border-gray-200 bg-white touch-none"
style={{touchAction:"none"}}
onMouseDown={(e)=>startDrawing(e,clientSigRef)}
onMouseMove={(e)=>draw(e,clientSigRef)}
onMouseUp={stopDrawing}
onMouseLeave={stopDrawing}
onTouchStart={(e)=>startDrawing(e,clientSigRef)}
onTouchMove={(e)=>draw(e,clientSigRef)}
onTouchEnd={stopDrawing}
/>
</div>
<button
type="button"
disabled={formBusy}
onClick={()=>clearCanvas(clientSigRef)}
className="text-red-500 text-sm mb-4 w-full sm:w-auto text-left sm:text-center disabled:opacity-50"
>
Clear Client Signature
</button>
<p className="text-sm mb-1">Driver Signature</p>

<div ref={driverSigWrapRef} className={`w-full max-w-full mb-2 h-[180px] sm:h-[220px] bg-gray-50 rounded-lg overflow-hidden ${fieldErrors.driverSignature ? "ring-2 ring-red-500" : ""} ${formBusy ? "pointer-events-none opacity-60" : ""}`}>
<canvas
ref={driverSigRef}
className="w-full h-full block border border-gray-200 bg-white touch-none"
style={{touchAction:"none"}}
onMouseDown={(e)=>startDrawing(e,driverSigRef)}
onMouseMove={(e)=>draw(e,driverSigRef)}
onMouseUp={stopDrawing}
onMouseLeave={stopDrawing}
onTouchStart={(e)=>startDrawing(e,driverSigRef)}
onTouchMove={(e)=>draw(e,driverSigRef)}
onTouchEnd={stopDrawing}
/>
</div>
<button
type="button"
disabled={formBusy}
onClick={()=>clearCanvas(driverSigRef)}
className="text-red-500 text-sm mb-4 w-full sm:w-auto text-left sm:text-center disabled:opacity-50"
>
Clear Driver Signature
</button>

<div className="mt-4 sticky bottom-0 z-10 bg-white p-2 sm:static sm:z-auto sm:bg-transparent sm:p-0 space-y-2">
{paymentFormMessage && (
<div className="text-sm text-center text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2" role="status">
{paymentFormMessage}
</div>
)}
{paymentSubmitError && (
<div className="text-sm text-center text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2" role="alert">
{paymentSubmitError}
</div>
)}
<button
type="button"
disabled={
  isSubmittingPayment ||
  paymentSubmitCooldown ||
  paymentSubmitErrorLock
}
onClick={() => void createPayment()}
className="bg-blue-600 text-white px-6 rounded-lg w-full sm:w-auto py-3 text-base font-medium disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
>
{isSubmittingPayment ? (
  <>
    <InlineSpinner />
    Submitting...
  </>
) : (
  "Submit Payment"
)}
</button>
</div>

</div>

)}

{/* PAYMENTS LIST */}

<div className="w-full max-w-full min-w-0 overflow-x-hidden">
{mergedPaymentsList.map((p:any) => {
  const paymentPhotos = normalizeFirestorePhotos(p.photos);
  return (
<div key={p.id} className="w-full max-w-3xl mx-auto p-4 sm:p-6 rounded-2xl shadow mb-4 bg-white">

<div className="font-semibold">{p.paymentId}</div>

{p._offlinePending && (
<div className="text-xs font-medium text-amber-800 bg-amber-100 inline-block px-2 py-0.5 rounded mb-1">
Pending sync
</div>
)}

<div>Status: {p.status}</div>

<div>Client: {p.clientName}</div>

<div>Amount: Rs {p.amount}</div>
{/* CLIENT SIGNATURE */}

{p.clientSignature && (

<div className="mt-3">

<p className="text-sm font-semibold">Client Signature</p>

<img
src={p.clientSignature}
className="border max-w-full w-full h-auto cursor-pointer"
onClick={() => openImagePreview(String(p.clientSignature).trim())}
onError={() =>
  logImagePreviewError(
    "payments-client-sig",
    String(p.clientSignature).slice(0, 80)
  )
}
alt=""
/>

</div>

)}

{/* DRIVER SIGNATURE */}

{p.driverSignature && (

<div className="mt-3">

<p className="text-sm font-semibold">Driver Signature</p>

<img
src={p.driverSignature}
className="border max-w-full w-full h-auto cursor-pointer"
onClick={() => openImagePreview(String(p.driverSignature).trim())}
onError={() =>
  logImagePreviewError(
    "payments-driver-sig",
    String(p.driverSignature).slice(0, 80)
  )
}
alt=""
/>

</div>

)}
{paymentPhotos.length > 0 && (
<div className="mt-3">

<p className="text-sm font-semibold">Payment Photos</p>

<div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full max-w-full">

{paymentPhotos.map((photo: string, index: number) => (
<img
key={`${p.id}-ph-${index}`}
src={photo}
className="w-full h-24 object-cover rounded cursor-pointer"
onClick={() => openImagePreview(photo)}
onError={() => logImagePreviewError("payments-photo-grid", photo)}
alt=""
/>
))}

</div>

</div>
)}

{isManager &&
  !p._offlinePending &&
  p.status === "pending_assignment" && (
    <div className="mt-3 flex flex-col gap-2 w-full max-w-full min-w-0">
      <div className="flex flex-col sm:flex-row gap-2 w-full max-w-full min-w-0">
        <select
          className={`border p-2 rounded w-full sm:flex-1 min-w-0 ${
            assignErrors.assignDriver
              ? "border-red-500 ring-1 ring-red-300"
              : ""
          }`}
          value={assignDriver}
          onChange={(e) => {
            setAssignDriver(e.target.value);
            setAssignErrors({});
          }}
        >
          <option value="">Select Driver</option>
          {(driverSelectUsers.length > 0
            ? driverSelectUsers
            : usersList.filter(
                (u: any) =>
                  String(u?.role || "").toLowerCase().trim() === "driver"
              )
          ).map((u: any) => (
            <option key={u.email} value={u.email}>
              {u.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void assignDriverToPayment(p)}
          className="bg-indigo-600 text-white px-4 py-2 rounded w-full sm:w-auto shrink-0"
        >
          Assign Driver
        </button>
      </div>
    </div>
  )}

{isDriver &&
  (p.status === "assigned" || p.status === "Assigned") &&
  p.assignedTo === user.email &&
  !p._offlinePending && (
    <div className="mt-3 flex flex-col sm:flex-row gap-2 w-full max-w-full">
      <button
        type="button"
        onClick={() => void openPaymentPdfInNewTab(p)}
        className="bg-slate-700 text-white px-4 py-2 rounded w-full sm:w-auto"
      >
        Open PDF
      </button>
      <button
        type="button"
        onClick={() => void submitDriverPaymentCollectionFor(p)}
        className="bg-blue-600 text-white px-4 py-2 rounded w-full sm:w-auto"
      >
        Submit collection (signatures above)
      </button>
    </div>
  )}

<div>Collected By: {getDriverName(p.createdBy)}</div>
<div>Created: {formatDate(p.createdAt)}</div>

{canActOnPayments && p.status==="Collected" && !p._offlinePending && (

<div className="flex flex-col sm:flex-row gap-2 mt-3 w-full max-w-full">

<button
type="button"
onClick={()=>approvePayment(p)}
className="bg-green-600 text-white px-4 py-2 rounded w-full sm:w-auto"
>
Approve
</button>

<button
type="button"
onClick={()=>rejectPayment(p)}
className="bg-red-600 text-white px-4 py-2 rounded w-full sm:w-auto"
>
Reject
</button>

</div>

)}

<button
type="button"
onClick={() => void downloadPDF(p)}
className="bg-gray-800 text-white px-4 py-2 rounded mt-3 w-full sm:w-auto"
>
Download PDF
</button>

{(p.status === "Approved" || p.status === "Rejected") && (
<SendDocumentToClientRow
                  docId={p.id}
                  collection="payments"
                  docData={p}
                  usersList={usersList}
                />
)}

</div>

);
})}
</div>

</div>
</div>

);

}