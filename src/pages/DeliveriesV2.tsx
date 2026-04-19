import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type TouchEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  deleteDoc,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import {
  deleteObject,
  getDownloadURL,
  listAll,
  ref,
  type StorageReference,
} from "firebase/storage";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db, storage } from "../firebase/firebaseConfig";
import { normalizeRole } from "../utils/userRole";
import { awaitResumableUpload } from "../utils/awaitResumableStorageUpload";

const REGIONS = [
  { value: "north", label: "North" },
  { value: "west", label: "West" },
  { value: "east", label: "East" },
  { value: "supermarket", label: "Supermarket" },
  { value: "pickup", label: "Pickup" },
] as const;

type Region = (typeof REGIONS)[number]["value"];

type PreparedByOption = { label: string; value: string };

const FALLBACK_PREPARED_BY: PreparedByOption[] = [
  { label: "Yash", value: "Yash" },
  { label: "Admin", value: "Admin" },
];

type DeliveryV2 = {
  id: string;
  invoice: string;
  client: string;
  region: string;
  fileUrl: string;
  fileName: string;
  status: string;
  createdAt?: unknown;
  sendToCIM?: boolean;
  opsSigned?: boolean;
  opsSignedAt?: unknown;
  preparedBy?: string;
  plannedDeliveryDate?: string;
  opsSignature?: string;
  clientName?: string;
  clientSigned?: boolean;
  clientSignedAt?: unknown;
};

function normRegion(s: string) {
  return String(s || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "");
}

function parseInvoiceClientFromFileName(name: string): {
  invoice: string;
  client: string;
} {
  const base = name.replace(/\.pdf$/i, "").trim();
  const sep = " - ";
  const i = base.indexOf(sep);
  if (i === -1) {
    return { invoice: base || "unknown", client: "" };
  }
  return {
    invoice: base.slice(0, i).trim() || "unknown",
    client: base.slice(i + sep.length).trim(),
  };
}

function useUserRoleAndRegion() {
  const [roleLoading, setRoleLoading] = useState(true);
  const [role, setRole] = useState("");
  const [driverRegion, setDriverRegion] = useState<string | null>(null);

  useEffect(() => {
    const auth = getAuth();
    const email = auth.currentUser?.email?.toLowerCase();
    if (!email) {
      setRoleLoading(false);
      return;
    }

    const q = query(
      collection(db, "users"),
      where("email", "==", email)
    );

    (async () => {
      try {
        const snap = await getDocs(q);
        if (snap.empty) {
          setRole("");
          setDriverRegion(null);
          return;
        }
        const data = snap.docs[0].data();
        setRole(normalizeRole(data.role));
        const r = data.region;
        setDriverRegion(typeof r === "string" ? normRegion(r) : null);
      } finally {
        setRoleLoading(false);
      }
    })();
  }, []);

  return { roleLoading, role, driverRegion };
}

function SignaturePad({
  onClearRef,
}: {
  onClearRef?: { current: (() => void) | null };
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const clear = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    ctx?.clearRect(0, 0, c.width, c.height);
  }, []);

  useEffect(() => {
    if (onClearRef) onClearRef.current = clear;
  }, [clear, onClearRef]);

  const pos = (e: MouseEvent | TouchEvent) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    const clientX =
      "touches" in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
    const clientY =
      "touches" in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
    return { x: clientX - r.left, y: clientY - r.top };
  };

  const start = (e: MouseEvent | TouchEvent) => {
    e.preventDefault();
    drawing.current = true;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: MouseEvent | TouchEvent) => {
    if (!drawing.current) return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.lineTo(x, y);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.stroke();
  };

  const stop = () => {
    drawing.current = false;
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const w = 400;
    const h = 160;
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    c.width = w;
    c.height = h;
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full max-w-md border border-gray-300 rounded bg-white touch-none"
      style={{ touchAction: "none" }}
      onMouseDown={start}
      onMouseMove={draw}
      onMouseUp={stop}
      onMouseLeave={stop}
      onTouchStart={start}
      onTouchMove={draw}
      onTouchEnd={stop}
    />
  );
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Ops sign: right-side on last page — signature on “Vérifié par”, name on “Préparé par”. */
async function embedOpsSignOnPdf(
  pdfUrl: string,
  signatureDataUrl: string,
  preparedByName: string
): Promise<Uint8Array> {
  const res = await fetch(pdfUrl);
  const existing = await res.arrayBuffer();
  const pdfDoc = await PDFDocument.load(existing);
  const pngBytes = dataUrlToUint8Array(signatureDataUrl);
  const pngImage = await pdfDoc.embedPng(pngBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const page = pages[pages.length - 1];
  page.drawImage(pngImage, {
    x: 360,
    y: 95,
    width: 140,
    height: 50,
  });
  page.drawText(preparedByName, {
    x: 380,
    y: 83,
    size: 11,
    font,
    color: rgb(0, 0, 0),
  });
  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}

/** Remove all objects under deliveries_v2/{id}/ (files and nested prefixes). */
async function deleteDeliveryStorageFolder(deliveryId: string) {
  const root = ref(storage, `deliveries_v2/${deliveryId}`);
  async function delUnder(r: StorageReference) {
    const list = await listAll(r);
    await Promise.all(list.items.map((item) => deleteObject(item)));
    await Promise.all(list.prefixes.map((p) => delUnder(p)));
  }
  await delUnder(root);
}

async function embedPngSignatureOnPdf(
  pdfUrl: string,
  pngDataUrl: string
): Promise<Uint8Array> {
  const res = await fetch(pdfUrl);
  const existing = await res.arrayBuffer();
  const pdfDoc = await PDFDocument.load(existing);
  const bytes = dataUrlToUint8Array(pngDataUrl);
  const png = await pdfDoc.embedPng(bytes);
  const pages = pdfDoc.getPages();
  const page = pages[pages.length - 1];
  const { width, height } = page.getSize();
  const sigW = 180;
  const sigH = 70;
  page.drawImage(png, {
    x: Math.max(24, width - sigW - 48),
    y: 48,
    width: sigW,
    height: sigH,
  });
  return pdfDoc.save();
}

export default function DeliveriesV2() {
  const { roleLoading, role, driverRegion } = useUserRoleAndRegion();
  const isDriver = normalizeRole(role) === "driver";

  const [list, setList] = useState<DeliveryV2[]>([]);
  const [preparedByOptions, setPreparedByOptions] = useState<PreparedByOption[]>(
    FALLBACK_PREPARED_BY
  );
  const [search, setSearch] = useState("");

  const [file, setFile] = useState<File | null>(null);
  const [region, setRegion] = useState<Region>("north");
  const [sendToCIM, setSendToCIM] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [opsModal, setOpsModal] = useState<DeliveryV2 | null>(null);
  const [preparedBy, setPreparedBy] = useState("");
  const [plannedDate, setPlannedDate] = useState("");
  const opsClearSig = useRef<(() => void) | null>(null);
  const opsCanvasWrapRef = useRef<HTMLDivElement>(null);

  const [clientModal, setClientModal] = useState<DeliveryV2 | null>(null);
  const [clientNameInput, setClientNameInput] = useState("");
  const clientClearSig = useRef<(() => void) | null>(null);
  const clientCanvasWrapRef = useRef<HTMLDivElement>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, "deliveries_v2"),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      const rows: DeliveryV2[] = [];
      snap.forEach((d) =>
        rows.push({ id: d.id, ...(d.data() as Omit<DeliveryV2, "id">) })
      );
      setList(rows);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "users"), (snap) => {
      const users: { email: string; name: string; role: string }[] = [];
      snap.forEach((d) => {
        const x = d.data();
        const role = normalizeRole(x.role);
        if (role !== "ops" && role !== "admin") return;
        const email = String(x.email || "").toLowerCase();
        const name =
          String(x.name != null ? x.name : "")
            .trim()
            .replace(/\s+/g, " ") || email || "Unknown";
        users.push({ email, name, role });
      });
      users.sort((a, b) => a.name.localeCompare(b.name));
      console.log("users", users);

      const opts: PreparedByOption[] = users.map((u) => ({
        label: u.name,
        value: u.name,
      }));
      setPreparedByOptions(
        opts.length > 0 ? opts : FALLBACK_PREPARED_BY
      );
      if (opts.length === 0) {
        console.log("Prepared By: no ops/admin in Firestore, using fallback", FALLBACK_PREPARED_BY);
      }
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((d) => {
      if (!q) return true;
      return (
        String(d.invoice).toLowerCase().includes(q) ||
        String(d.client).toLowerCase().includes(q)
      );
    });
  }, [list, search]);

  const driverList = useMemo(() => {
    if (!isDriver || !driverRegion) return [];
    return filtered.filter(
      (d) =>
        d.status === "ready" && normRegion(String(d.region)) === driverRegion
    );
  }, [filtered, isDriver, driverRegion]);

  const opsList = filtered;

  const handleDeleteDelivery = async (d: DeliveryV2) => {
    if (
      !confirm("Are you sure you want to delete this delivery?")
    ) {
      return;
    }
    setDeletingId(d.id);
    try {
      await deleteDeliveryStorageFolder(d.id);
      await deleteDoc(doc(db, "deliveries_v2", d.id));
      if (opsModal?.id === d.id) setOpsModal(null);
      if (clientModal?.id === d.id) setClientModal(null);
      alert("Delivery deleted");
    } catch (e) {
      console.error(e);
      alert("Delete failed. Check storage rules and console.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleUpload = async () => {
    if (!file || file.type !== "application/pdf") {
      alert("Please choose a PDF file.");
      return;
    }
    const auth = getAuth();
    if (!auth.currentUser) return;

    setUploading(true);
    try {
      const { invoice, client } = parseInvoiceClientFromFileName(file.name);
      const docRef = doc(collection(db, "deliveries_v2"));
      const path = `deliveries_v2/${docRef.id}/${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const storageRef = ref(storage, path);
      await awaitResumableUpload(storageRef, file, {
        contentType: "application/pdf",
      });
      const fileUrl = await getDownloadURL(storageRef);

      await setDoc(docRef, {
        invoice,
        client,
        region,
        fileUrl,
        fileName: file.name,
        status: "new",
        createdAt: serverTimestamp(),
        sendToCIM,
      });

      setFile(null);
      setSendToCIM(false);
    } catch (e) {
      console.error(e);
      alert("Upload failed. Check console / rules.");
    } finally {
      setUploading(false);
    }
  };

  const saveOpsSign = async () => {
    if (!opsModal || !preparedBy) {
      alert("Select Prepared By.");
      return;
    }
    if (!opsModal.fileUrl) {
      alert("No PDF to sign.");
      return;
    }
    const canvas = opsCanvasWrapRef.current?.querySelector("canvas");
    if (!canvas) return;
    const signatureDataUrl = canvas.toDataURL("image/png");
    if (signatureDataUrl.length < 500) {
      alert("Please add a signature.");
      return;
    }

    try {
      const pdfBytes = await embedOpsSignOnPdf(
        opsModal.fileUrl,
        signatureDataUrl,
        preparedBy
      );
      const path = `deliveries_v2/${opsModal.id}/ops_signed.pdf`;
      const storageRef = ref(storage, path);
      await awaitResumableUpload(storageRef, pdfBytes, {
        contentType: "application/pdf",
      });
      const newUrl = await getDownloadURL(storageRef);

      const payload: Record<string, unknown> = {
        fileUrl: newUrl,
        status: "ready",
        opsSigned: true,
        opsSignedAt: serverTimestamp(),
        preparedBy,
      };
      if (normRegion(String(opsModal.region)) === "supermarket" && plannedDate) {
        payload.plannedDeliveryDate = plannedDate;
      }

      await updateDoc(doc(db, "deliveries_v2", opsModal.id), payload);
      setOpsModal(null);
      setPreparedBy("");
      setPlannedDate("");
      opsClearSig.current?.();
    } catch (e) {
      console.error(e);
      alert("Could not save signed PDF. Check console / CORS / storage rules.");
    }
  };

  const saveClientSign = async () => {
    if (!clientModal || !clientNameInput.trim()) {
      alert("Enter client name.");
      return;
    }
    const canvas = clientCanvasWrapRef.current?.querySelector(
      "canvas"
    ) as HTMLCanvasElement | null;
    if (!canvas) return;
    const sig = canvas.toDataURL("image/png");
    if (sig.length < 500) {
      alert("Please add a signature.");
      return;
    }

    try {
      const newBytes = await embedPngSignatureOnPdf(clientModal.fileUrl, sig);
      const path = `deliveries_v2/${clientModal.id}/signed_client_${Date.now()}.pdf`;
      const storageRef = ref(storage, path);
      await awaitResumableUpload(storageRef, newBytes, {
        contentType: "application/pdf",
      });
      const newUrl = await getDownloadURL(storageRef);

      await updateDoc(doc(db, "deliveries_v2", clientModal.id), {
        clientName: clientNameInput.trim(),
        clientSigned: true,
        clientSignedAt: serverTimestamp(),
        status: "completed",
        fileUrl: newUrl,
      });

      setClientModal(null);
      setClientNameInput("");
      clientClearSig.current?.();
    } catch (e) {
      console.error(e);
      alert("Could not sign PDF. Check CORS / file access.");
    }
  };

  if (roleLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <p className="text-gray-600">Loading…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold">Deliveries V2</h1>
          <Link
            to="/"
            className="text-sm text-blue-600 hover:underline"
          >
            Back to dashboard
          </Link>
        </div>

        {!isDriver && (
          <section className="bg-white rounded-xl shadow p-4 space-y-3">
            <h2 className="font-medium">Upload</h2>
            <input
              type="file"
              accept="application/pdf"
              className="block w-full text-sm"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <p className="text-xs text-gray-500">
              Filename: <code>Invoice - Client.pdf</code>
            </p>
            <label className="block text-sm">
              Region
              <select
                className="mt-1 border rounded w-full p-2"
                value={region}
                onChange={(e) => setRegion(e.target.value as Region)}
              >
                {REGIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={sendToCIM}
                onChange={(e) => setSendToCIM(e.target.checked)}
              />
              Send to CIM
            </label>
            <button
              type="button"
              disabled={uploading || !file}
              onClick={handleUpload}
              className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
            >
              {uploading ? "Uploading…" : "Upload"}
            </button>
          </section>
        )}

        <section className="bg-white rounded-xl shadow p-4 space-y-3">
          <h2 className="font-medium">
            {isDriver ? "My deliveries (ready)" : "All deliveries"}
          </h2>
          <input
            type="search"
            placeholder="Search invoice or client…"
            className="border rounded w-full p-2 text-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <ul className="divide-y">
            {(isDriver ? driverList : opsList).map((d) => (
              <li key={d.id} className="py-3 space-y-2">
                <div className="text-sm">
                  <div>
                    <span className="font-medium">{d.invoice}</span>
                    {d.client ? ` — ${d.client}` : ""}
                  </div>
                  <div className="text-gray-600">
                    Region: {d.region} · Status: {d.status}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {d.fileUrl && (
                    <a
                      href={d.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm text-blue-600 underline"
                    >
                      Open PDF
                    </a>
                  )}
                  {!isDriver && d.status === "new" && (
                    <button
                      type="button"
                      className="text-sm bg-indigo-600 text-white px-3 py-1 rounded"
                      onClick={() => setOpsModal(d)}
                    >
                      Sign (Ops)
                    </button>
                  )}
                  {isDriver && d.status === "ready" && (
                    <button
                      type="button"
                      className="text-sm bg-green-600 text-white px-3 py-1 rounded"
                      onClick={() => setClientModal(d)}
                    >
                      Sign (Client)
                    </button>
                  )}
                  {!isDriver && (
                    <button
                      type="button"
                      className="text-sm bg-red-600 text-white px-3 py-1 rounded disabled:opacity-50"
                      disabled={deletingId === d.id}
                      onClick={() => handleDeleteDelivery(d)}
                    >
                      {deletingId === d.id ? "Deleting…" : "Delete"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {(isDriver ? driverList : opsList).length === 0 && (
            <p className="text-sm text-gray-500">No rows to show.</p>
          )}
        </section>
      </div>

      {opsModal && (
        <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4 z-50">
          <div
            className="bg-white w-full max-w-4xl md:rounded-xl shadow-xl flex flex-col overflow-hidden"
            style={{ height: "min(90vh, 900px)", maxHeight: "90vh" }}
          >
            {/* TOP ~65% — PDF */}
            <div className="flex-[1_1_65%] min-h-0 flex flex-col border-b border-gray-200">
              <div className="shrink-0 px-3 py-2 border-b border-gray-100 bg-gray-50 flex items-center justify-between gap-2">
                <h3 className="font-semibold text-sm truncate">
                  Ops sign — {opsModal.invoice}
                </h3>
                <button
                  type="button"
                  className="text-sm text-gray-600 hover:text-gray-900 shrink-0"
                  onClick={() => setOpsModal(null)}
                >
                  Close
                </button>
              </div>
              {opsModal.fileUrl ? (
                <>
                  <div className="shrink-0 px-3 py-2 border-b border-gray-100 bg-white">
                    <button
                      type="button"
                      className="w-full rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-900 hover:bg-indigo-100"
                      onClick={() =>
                        window.open(
                          String(opsModal.fileUrl),
                          "_blank",
                          "noopener,noreferrer"
                        )
                      }
                    >
                      Open PDF (new tab)
                    </button>
                  </div>
                  <iframe
                    title="Delivery PDF"
                    src={`https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(String(opsModal.fileUrl))}`}
                    className="w-full flex-1 min-h-0 bg-gray-100 border-0"
                  />
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-500 text-sm">
                  No PDF URL
                </div>
              )}
            </div>

            {/* BOTTOM ~35% — form */}
            <div className="flex-[1_1_35%] min-h-0 overflow-y-auto p-4 flex flex-col gap-3">
              <label className="block text-sm shrink-0">
                Prepared By
                <select
                  className="mt-1 border rounded w-full p-2 bg-white"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                >
                  <option value="">Select…</option>
                  {preparedByOptions.map((opt, i) => (
                    <option key={`${opt.value}-${i}`} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              {normRegion(String(opsModal.region)) === "supermarket" && (
                <label className="block text-sm shrink-0">
                  Planned delivery date
                  <input
                    type="date"
                    className="mt-1 border rounded w-full p-2"
                    value={plannedDate}
                    onChange={(e) => setPlannedDate(e.target.value)}
                  />
                </label>
              )}
              <div className="shrink-0">
                <p className="text-sm mb-1">Signature</p>
                <div ref={opsCanvasWrapRef} className="max-w-full overflow-x-auto">
                  <SignaturePad onClearRef={opsClearSig} />
                </div>
              </div>
              <div className="flex gap-2 mt-auto pt-2 shrink-0">
                <button
                  type="button"
                  className="flex-1 border rounded py-2.5 text-sm"
                  onClick={() => opsClearSig.current?.()}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="flex-1 bg-gray-200 rounded py-2.5 text-sm"
                  onClick={() => setOpsModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="flex-1 bg-blue-600 text-white rounded py-2.5 text-sm"
                  onClick={saveOpsSign}
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {clientModal && (
        <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-4 z-50">
          <div
            ref={clientCanvasWrapRef}
            className="bg-white w-full md:max-w-lg md:rounded-xl p-4 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-semibold mb-3">
              Client sign — {clientModal.invoice}
            </h3>
            <label className="block text-sm mb-2">
              Client name
              <input
                className="mt-1 border rounded w-full p-2"
                value={clientNameInput}
                onChange={(e) => setClientNameInput(e.target.value)}
                placeholder="As on delivery"
              />
            </label>
            <p className="text-sm mb-1">Signature</p>
            <SignaturePad onClearRef={clientClearSig} />
            <div className="flex gap-2 mt-4">
              <button
                type="button"
                className="flex-1 border rounded py-2"
                onClick={() => clientClearSig.current?.()}
              >
                Clear
              </button>
              <button
                type="button"
                className="flex-1 bg-gray-200 rounded py-2"
                onClick={() => setClientModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="flex-1 bg-green-600 text-white rounded py-2"
                onClick={saveClientSign}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
