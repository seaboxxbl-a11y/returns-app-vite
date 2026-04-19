import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useNavigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { auth, db, functions, storage } from "../firebase/firebaseConfig";
import { buildStoragePathWithYyyyMmDd } from "../utils/clientDocumentPdfBuilders";
import { normalizeRole } from "../utils/userRole";

type DeliveryV3 = {
  id: string;
  invoice: string;
  client: string;
  region: string;
  fileUrl: string;
  status: "new" | "ready" | "signed" | "completed" | string;
  sendToCIM?: boolean;
  createdAt?: unknown;
  opsSigned?: boolean;
  opsSignedAt?: unknown;
  opsSignedBy?: string;
  clientSigned?: boolean;
  clientSignedAt?: unknown;
  clientSignedBy?: string;
  completedAt?: unknown;
  visibleUntil?: number;
  deliveryDate?: string | null;
  plannedDate?: unknown;
  deliveryType?: "normal" | "logidis";
  logidisPhotoUrl?: string;
};

const formatDate = (ts: any) => {
  if (!ts) return "-";
  try {
    return ts.toDate().toLocaleString();
  } catch {
    return "-";
  }
};

const isV3ClientSigned = (d: DeliveryV3): boolean => {
  return d.status === "signed" || d.clientSigned === true;
};

const REGION_OPTIONS = [
  "north",
  "west",
  "east",
  "supermarket",
  "pickup",
  "logidis",
] as const;

function parseInvoiceClient(fileName: string): { invoice: string; client: string } {
  const base = fileName.replace(/\.pdf$/i, "").trim();
  const sep = " - ";
  const idx = base.indexOf(sep);
  if (idx < 0) {
    return { invoice: base || "unknown", client: "UNKNOWN" };
  }
  return {
    invoice: base.slice(0, idx).trim() || "unknown",
    client: base.slice(idx + sep.length).trim() || "UNKNOWN",
  };
}

function canvasToBase64Png(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/png");
}

function canvasHasInk(canvas: HTMLCanvasElement): boolean {
  return canvas.toDataURL("image/png").length > 1400;
}

function isLogidisRegion(d: { region?: string }): boolean {
  return String(d.region ?? "").trim().toLowerCase() === "logidis";
}

function isLogidisDelivery(d: { deliveryType?: string }): boolean {
  return (d.deliveryType ?? "normal") === "logidis";
}

function resolveV3FileUrl(d: DeliveryV3 & Record<string, unknown>): string {
  return String(
    d.logidisPhotoUrl ||
      d.fileUrl ||
      (d as { fileURL?: string }).fileURL ||
      (d as { pdfUrl?: string }).pdfUrl ||
      (d as { downloadURL?: string }).downloadURL ||
      (d as { url?: string }).url ||
      "",
  ).trim();
}

function logidisDateInputValue(d: DeliveryV3): string {
  const v = d.deliveryDate as unknown;
  if (!v) return "";
  if (typeof v === "string") return v.slice(0, 10);
  if (
    typeof v === "object" &&
    v !== null &&
    "toDate" in v &&
    typeof (v as { toDate: () => Date }).toDate === "function"
  ) {
    try {
      return (v as { toDate: () => Date }).toDate().toISOString().slice(0, 10);
    } catch {
      return "";
    }
  }
  return "";
}

function sendToCIMLogidisPlaceholder(url: string): void {
  void url;
}

function formatDeliveryDateDisplay(iso: string | null | undefined): string | null {
  const s = String(iso ?? "").trim();
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return s;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function imageFileToPngDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          const ctx = c.getContext("2d");
          if (!ctx) {
            reject(new Error("no context"));
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve(c.toDataURL("image/png"));
        } catch (e) {
          reject(e);
        }
      };
      img.onerror = () => reject(new Error("image load failed"));
      img.src = fr.result as string;
    };
    fr.onerror = () => reject(new Error("read failed"));
    fr.readAsDataURL(file);
  });
}

export default function DeliveriesV3() {
  const [list, setList] = useState<DeliveryV3[]>([]);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState("");
  const [driverRegion, setDriverRegion] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadRegion, setUploadRegion] = useState<(typeof REGION_OPTIONS)[number]>("north");
  const [sendToCIM, setSendToCIM] = useState(false);
  const [uploadDeliveryType, setUploadDeliveryType] = useState<"normal" | "logidis">("normal");
  const [uploading, setUploading] = useState(false);
  const [logidisUploadingId, setLogidisUploadingId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const [signing, setSigning] = useState<DeliveryV3 | null>(null);
  const [signType, setSignType] = useState<"ops" | "client" | null>(null);
  const [preparedBy, setPreparedBy] = useState("");
  const [opsDeliveryDate, setOpsDeliveryDate] = useState("");
  const [clientName, setClientName] = useState("");
  const [savingSign, setSavingSign] = useState(false);
  const [logidisPhoto, setLogidisPhoto] = useState<File | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [signerNameForAudit, setSignerNameForAudit] = useState("unknown");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const signatureRef = canvasRef as MutableRefObject<
    (HTMLCanvasElement & { clear?: () => void }) | null
  >;
  const navigate = useNavigate();
  const isDriver = role === "driver";

  const toggleItem = (id: string) => {
    setExpandedItems((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleDownload = (url: string, invoice: string, client: string) => {
    if (!url) return;

    const fileName = `${invoice} - ${client}.pdf`;

    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleOpenPdf = (url: string) => {
    if (!url) return;
    window.open(url, "_blank");
  };

  const openClientSignModal = (delivery: DeliveryV3) => {
    if (isLogidisDelivery(delivery)) {
      alert("Logidis deliveries use photo proof on the delivery row (no signature modal).");
      return;
    }
    const schedLabel = formatDeliveryDateDisplay(delivery.deliveryDate);
    if (!schedLabel) {
      alert("Delivery date is missing. OPS must sign with a scheduled date first.");
      return;
    }
    setSigning(delivery);
    setSignType("client");
  };

  useEffect(() => {
    const q = query(collection(db, "deliveries_v3"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      const rows: DeliveryV3[] = [];
      snap.forEach((d) => rows.push({ id: d.id, ...(d.data() as Omit<DeliveryV3, "id">) }));
      setList(rows);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u?.email) {
        setRole("");
        setDriverRegion("");
        setSignerNameForAudit("unknown");
        return;
      }
      const uq = query(collection(db, "users"), where("email", "==", u.email.toLowerCase()));
      const stop = onSnapshot(uq, (snap) => {
        if (snap.empty) {
          setRole("");
          setDriverRegion("");
          setSignerNameForAudit(
            u.displayName?.trim() || u.email || "unknown"
          );
          return;
        }
        const data = snap.docs[0].data() as Record<string, unknown>;
        setRole(normalizeRole(data.role));
        setDriverRegion(String(data.region ?? "").trim().toLowerCase());
        const nm = String(data.name ?? "").trim();
        setSignerNameForAudit(
          nm || u.displayName?.trim() || u.email || "unknown"
        );
      });
      return () => stop();
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!signing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    (canvas as HTMLCanvasElement & { clear?: () => void }).clear = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.beginPath();
    };
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    let drawing = false;
    const getPos = (e: MouseEvent | TouchEvent) => {
      const r = canvas.getBoundingClientRect();
      if ("touches" in e) {
        return {
          x: e.touches[0].clientX - r.left,
          y: e.touches[0].clientY - r.top,
        };
      }
      return {
        x: (e as MouseEvent).clientX - r.left,
        y: (e as MouseEvent).clientY - r.top,
      };
    };

    const start = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      drawing = true;
      const { x, y } = getPos(e);
      ctx.beginPath();
      ctx.moveTo(x, y);
    };
    const draw = (e: MouseEvent | TouchEvent) => {
      if (!drawing) return;
      e.preventDefault();
      const { x, y } = getPos(e);
      ctx.lineTo(x, y);
      ctx.stroke();
    };
    const stop = () => {
      drawing = false;
    };

    canvas.addEventListener("mousedown", start as EventListener);
    canvas.addEventListener("mousemove", draw as EventListener);
    window.addEventListener("mouseup", stop);
    canvas.addEventListener("touchstart", start as EventListener, { passive: false });
    canvas.addEventListener("touchmove", draw as EventListener, { passive: false });
    window.addEventListener("touchend", stop);

    return () => {
      canvas.removeEventListener("mousedown", start as EventListener);
      canvas.removeEventListener("mousemove", draw as EventListener);
      window.removeEventListener("mouseup", stop);
      canvas.removeEventListener("touchstart", start as EventListener);
      canvas.removeEventListener("touchmove", draw as EventListener);
      window.removeEventListener("touchend", stop);
    };
  }, [signing]);

  const visibleList = useMemo(() => {
    const normalizedDriverRegion = driverRegion.trim().toLowerCase();
    if (role !== "driver") return list;
    return list.filter((d) => {
      if (String(d.region ?? "").trim().toLowerCase() !== normalizedDriverRegion) {
        return false;
      }
      if (isLogidisDelivery(d) && !isV3ClientSigned(d)) return true;
      if (d.status === "ready") return true;
      if (d.status === "signed" || d.status === "completed") {
        const until = typeof d.visibleUntil === "number" ? d.visibleUntil : 0;
        return until > Date.now();
      }
      return false;
    });
  }, [list, role, driverRegion]);

  const filteredDeliveries = useMemo(() => {
    const source = isDriver ? list : visibleList;

    return source.filter((d) => {
      if (isDriver) {
        if (!regionFilter || regionFilter === "all") {
          return false;
        }
        if (d.region !== regionFilter) {
          return false;
        }
        const hasOpsSigned = !!d.opsSignedAt;
        const hasClientSigned = !!d.clientSignedAt;
        const now = Date.now();
        const ca = d.clientSignedAt as { toDate?: () => Date } | undefined;
        const clientSignedTime = ca?.toDate
          ? ca.toDate().getTime()
          : d.clientSignedAt
            ? new Date(d.clientSignedAt as string | number).getTime()
            : null;
        const TWELVE_HOURS = 12 * 60 * 60 * 1000;
        const within12h =
          !!clientSignedTime && now - clientSignedTime <= TWELVE_HOURS;
        if (isLogidisDelivery(d) && !isV3ClientSigned(d)) {
          return true;
        }
        if (hasOpsSigned && !hasClientSigned) {
          return true;
        }
        if (hasClientSigned && within12h) {
          return true;
        }
        return false;
      }
      if (regionFilter !== "all" && d.region !== regionFilter) {
        return false;
      }

      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const invoiceMatch = (d.invoice || "").toLowerCase().includes(term);
        const clientMatch = (d.client || "").toLowerCase().includes(term);
        if (!invoiceMatch && !clientMatch) return false;
      }

      if (activeFilter === "ops") return !d.opsSignedAt && !isLogidisDelivery(d);
      if (activeFilter === "client") {
        return isLogidisDelivery(d)
          ? !isV3ClientSigned(d)
          : !!(d.opsSignedAt && !d.clientSignedAt);
      }
      if (activeFilter === "completed") return d.status === "signed";
      if (activeFilter === "today") {
        const today = new Date().toDateString();
        const date =
          (d.clientSignedAt as { toDate?: () => Date } | undefined)?.toDate?.() ||
          (d.opsSignedAt as { toDate?: () => Date } | undefined)?.toDate?.() ||
          (d as { uploadedAt?: { toDate?: () => Date } }).uploadedAt?.toDate?.();
        if (!date) return false;
        return new Date(date).toDateString() === today;
      }
      if (activeFilter === "supermarket") return d.region === "supermarket";
      return true;
    });
  }, [list, visibleList, isDriver, activeFilter, regionFilter, searchTerm]);

  const resetSignModal = () => {
    setSigning(null);
    setSignType(null);
    setPreparedBy("");
    setOpsDeliveryDate("");
    setClientName("");
    setLogidisPhoto(null);
    setPreviewError(false);
  };

  const handleLogidisDeliveryDateChange = async (d: DeliveryV3, isoDate: string) => {
    if (!isLogidisDelivery(d)) return;
    try {
      await updateDoc(doc(db, "deliveries_v3", d.id), { deliveryDate: isoDate });
    } catch (e) {
      console.error(e);
      alert("Could not save delivery date");
    }
  };

  const handleLogidisUpload = async (d: DeliveryV3, file: File) => {
    if (!isLogidisDelivery(d)) return;
    const iso = logidisDateInputValue(d);
    if (!iso) {
      alert("Please set delivery date first.");
      return;
    }
    setLogidisUploadingId(d.id);
    try {
      const storagePath = `deliveries_logidis/${d.id}.jpg`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file, {
        contentType: file.type.startsWith("image/") ? file.type : "image/jpeg",
      });
      const url = await getDownloadURL(storageRef);
      await updateDoc(doc(db, "deliveries_v3", d.id), {
        logidisPhotoUrl: url,
        fileUrl: url,
        clientSigned: true,
        status: "signed",
        clientSignedAt: serverTimestamp(),
        clientSignedBy: signerNameForAudit || "unknown",
        completedAt: serverTimestamp(),
        visibleUntil: Date.now() + 12 * 60 * 60 * 1000,
      });
      if (d.sendToCIM === true) {
        sendToCIMLogidisPlaceholder(url);
      }
    } catch (e) {
      console.error(e);
      alert("Photo upload failed");
    } finally {
      setLogidisUploadingId(null);
    }
  };

  const handleUpload = async () => {
    if (!uploadFile) return;
    setUploading(true);
    try {
      const { invoice, client } = parseInvoiceClient(uploadFile.name);
      const storagePath = buildStoragePathWithYyyyMmDd(
        "deliveries_v3",
        uploadRegion,
        `${Date.now()}_${uploadFile.name}`
      );
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, uploadFile, { contentType: "application/pdf" });
      const downloadURL = await getDownloadURL(storageRef);

      const docRef = await addDoc(collection(db, "deliveries_v3"), {
        invoice,
        client,
        region: uploadRegion,
        fileUrl: downloadURL,
        status: "new",
        createdAt: serverTimestamp(),
        sendToCIM,
        deliveryType: uploadDeliveryType,
      });

      await updateDoc(docRef, {
        fileUrl: downloadURL,
      });

      setUploadFile(null);
      setSendToCIM(false);
      setUploadDeliveryType("normal");
      alert("Uploaded");
    } catch (e) {
      console.error(e);
      alert("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (item: DeliveryV3) => {
    if (normalizeRole(role) === "driver") {
      alert("You are not allowed to delete deliveries");
      return;
    }
    if (isV3ClientSigned(item)) {
      alert("Cannot delete a signed delivery");
      return;
    }
    const confirmDelete = confirm("Delete this delivery?");
    if (!confirmDelete) return;
    try {
      await deleteDoc(doc(db, "deliveries_v3", item.id));
      alert("Deleted successfully");
    } catch (err) {
      console.error(err);
      alert("Delete failed");
    }
  };

  const handleSaveSignature = async () => {
    if (!signing || !signType) return;

    if (isLogidisDelivery(signing)) {
      alert("Logidis deliveries use photo proof on the delivery row.");
      resetSignModal();
      return;
    }

    if (signing.status === "signed") {
      alert("Cannot modify a signed delivery");
      return;
    }

    let signatureImage: string;
    if (signType === "client" && isLogidisRegion(signing)) {
      if (!logidisPhoto) {
        alert("Please choose a photo.");
        return;
      }
      try {
        signatureImage = await imageFileToPngDataUrl(logidisPhoto);
      } catch {
        alert("Could not read image.");
        return;
      }
    } else {
      const canvas = canvasRef.current;
      if (!canvas || !canvasHasInk(canvas)) {
        alert("Please sign first.");
        return;
      }
      signatureImage = canvasToBase64Png(canvas);
    }

    const embedFn = httpsCallable(functions, "embedDeliverySignature");
    setSavingSign(true);
    try {
      if (signType === "ops") {
        const name = preparedBy.trim();
        if (!name) {
          alert("Enter prepared by");
          return;
        }
        if (!opsDeliveryDate.trim()) {
          alert("Please select delivery date");
          return;
        }

        const resp = await embedFn({
          deliveryId: signing.id,
          signatureImage,
          type: "ops",
          name,
          deliveryDate: opsDeliveryDate.trim(),
        });
        const nextFileUrl = String((resp.data as { fileUrl?: string })?.fileUrl ?? "").trim();
        if (!nextFileUrl) throw new Error("Missing fileUrl from backend");

        await updateDoc(doc(db, "deliveries_v3", signing.id), {
          fileUrl: nextFileUrl,
          status: "ready",
          opsSigned: true,
          opsSignedAt: serverTimestamp(),
          opsSignedBy: signerNameForAudit || "unknown",
          deliveryDate: opsDeliveryDate.trim(),
        });
      } else {
        const name = clientName.trim();
        if (!name) {
          alert("Enter client name");
          return;
        }
        const sched = formatDeliveryDateDisplay(signing.deliveryDate);
        if (!sched) {
          alert("Delivery date is missing. OPS must sign with a scheduled date first.");
          return;
        }
        const today = new Date();
        const formattedDate = today.toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "2-digit",
        });
        const resp = await embedFn({
          deliveryId: signing.id,
          signatureImage,
          type: "client",
          name,
          date: formattedDate,
        });
        const nextFileUrl = String((resp.data as { fileUrl?: string })?.fileUrl ?? "").trim();
        if (!nextFileUrl) throw new Error("Missing fileUrl from backend");

        await updateDoc(doc(db, "deliveries_v3", signing.id), {
          status: "signed",
          clientSigned: true,
          clientSignedAt: serverTimestamp(),
          clientSignedBy: signerNameForAudit || "unknown",
          fileUrl: nextFileUrl,
          completedAt: serverTimestamp(),
          visibleUntil: Date.now() + 12 * 60 * 60 * 1000,
        });
      }

      resetSignModal();
    } catch (e) {
      console.error(e);
      alert("Signature save failed");
    } finally {
      setSavingSign(false);
    }
  };

  const renderClientStylePreview = (url: string) => {
    if (!url) return <div>No preview available</div>;

    const isAndroid = /Android/i.test(navigator.userAgent);

    const finalUrl = isAndroid
      ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(url)}`
      : url;

    return (
      <div
        style={{
          height: "400px",
          border: "1px solid #ddd",
          borderRadius: "6px",
          overflow: "hidden",
          background: "#fff",
        }}
      >
        {previewError ? (
          <div style={{ textAlign: "center", padding: "20px" }}>
            <div>Preview unavailable</div>
            <button
              type="button"
              onClick={() => window.open(url, "_blank")}
              style={{
                marginTop: "10px",
                padding: "8px 12px",
                background: "#007bff",
                color: "#fff",
                border: "none",
                borderRadius: "4px",
              }}
            >
              Open PDF
            </button>
          </div>
        ) : (
          <iframe
            src={finalUrl}
            width="100%"
            height="100%"
            style={{ border: "none" }}
            title="Document preview"
            sandbox="allow-same-origin allow-scripts allow-popups"
            onError={() => setPreviewError(true)}
          />
        )}
      </div>
    );
  };

  return (
    <div
      style={{
        padding: "20px",
        background: "#f5f7fb",
        minHeight: "100vh",
      }}
    >
      <div
        style={{
          margin: "-20px -20px 24px -20px",
          padding: "20px 24px",
          minHeight: "80px",
          background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 45%, #1e3a8a 100%)",
          color: "#ffffff",
          boxShadow: "0 6px 24px rgba(30, 58, 138, 0.28)",
          position: "relative",
          display: "flex",
          alignItems: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            flexShrink: 0,
            position: "relative",
            zIndex: 1,
          }}
        >
          <img
            src="/logo.png"
            alt="Seaboxx Logo"
            style={{ height: 44, width: "auto", display: "block" }}
          />
          <button
            type="button"
            onClick={() => void navigate("/")}
            style={{
              background: "transparent",
              border: "none",
              color: "rgba(255,255,255,0.95)",
              fontSize: "14px",
              textDecoration: "underline",
              cursor: "pointer",
              padding: 0,
              fontWeight: 500,
            }}
          >
            Return to homepage
          </button>
        </div>
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%)",
            textAlign: "center",
            pointerEvents: "none",
            maxWidth: "min(70vw, 28rem)",
          }}
        >
          <h1
            style={{
              fontSize: "clamp(1.15rem, 3.5vw, 1.75rem)",
              fontWeight: 700,
              margin: 0,
              lineHeight: 1.2,
            }}
          >
            SEABOXX LTD
          </h1>
          <p style={{ margin: "8px 0 0 0", opacity: 0.92, fontSize: "15px" }}>
            Upload, sign, and track deliveries
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-6">
        {role !== "driver" && (
          <section
            className="space-y-3"
            style={{
              background: "#ffffff",
              borderRadius: "12px",
              padding: "20px",
              boxShadow: "0 6px 16px rgba(0,0,0,0.06)",
              marginBottom: "20px",
            }}
          >
            <h2
              className="text-gray-800"
              style={{ fontSize: "18px", fontWeight: "600", marginBottom: "10px" }}
            >
              Upload PDF
            </h2>
            <div className="flex flex-col md:flex-row gap-3 md:items-center flex-wrap">
              <select
                value={uploadDeliveryType}
                onChange={(e) =>
                  setUploadDeliveryType(e.target.value as "normal" | "logidis")
                }
                className="border border-gray-300 rounded px-3 py-2"
              >
                <option value="normal">Normal Delivery</option>
                <option value="logidis">Logidis Delivery</option>
              </select>
              <select
                value={uploadRegion}
                onChange={(e) => setUploadRegion(e.target.value as (typeof REGION_OPTIONS)[number])}
                className="border border-gray-300 rounded px-3 py-2"
              >
                {REGION_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={sendToCIM}
                  onChange={(e) => setSendToCIM(e.target.checked)}
                />
                <span>Send to CIM</span>
              </label>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                className="border border-gray-300 rounded px-2 py-1"
              />
              <button
                type="button"
                onClick={() => void handleUpload()}
                disabled={!uploadFile || uploading}
                style={{
                  borderRadius: "8px",
                  padding: "6px 12px",
                  fontSize: "13px",
                  cursor: !uploadFile || uploading ? "not-allowed" : "pointer",
                  background: "#2563eb",
                  color: "white",
                  border: "none",
                  opacity: !uploadFile || uploading ? 0.5 : 1,
                }}
              >
                {uploading ? "Uploading..." : "Upload PDF"}
              </button>
            </div>
          </section>
        )}

        <section
          className="p-4"
          style={{
            background: "#ffffff",
            borderRadius: "12px",
            boxShadow: "0 6px 16px rgba(0,0,0,0.06)",
          }}
        >
          <h2
            className="text-gray-800"
            style={{ fontSize: "18px", fontWeight: "600", marginBottom: "10px" }}
          >
            Deliveries
          </h2>
          {loading ? (
            <p className="text-gray-500">Loading...</p>
          ) : (
            <>
              {isDriver && (
                <div style={{ marginBottom: "15px" }}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Route</label>
                  <select
                    value={regionFilter}
                    onChange={(e) => setRegionFilter(e.target.value)}
                    style={{
                      padding: "8px",
                      borderRadius: "8px",
                      border: "1px solid #e5e7eb",
                      maxWidth: "280px",
                      width: "100%",
                    }}
                  >
                    <option value="all">Select route…</option>
                    {REGION_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r.charAt(0).toUpperCase() + r.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {!isDriver && (
                <>
                  <input
                    type="text"
                    placeholder="Search invoice or client..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{
                      padding: "10px",
                      borderRadius: "8px",
                      border: "1px solid #e5e7eb",
                      width: "100%",
                      maxWidth: "300px",
                      marginBottom: "10px",
                    }}
                  />
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: "8px",
                      marginBottom: "15px",
                    }}
                  >
                    {[
                      { key: "all", label: "All" },
                      { key: "ops", label: "Pending OPS" },
                      { key: "client", label: "Pending Client" },
                      { key: "completed", label: "Completed" },
                      { key: "today", label: "Today" },
                      { key: "supermarket", label: "Supermarkets" },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveFilter(tab.key)}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "8px",
                          border: "none",
                          cursor: "pointer",
                          background: activeFilter === tab.key ? "#2563eb" : "#e5e7eb",
                          color: activeFilter === tab.key ? "#fff" : "#111",
                        }}
                      >
                        {tab.label}
                      </button>
                    ))}
                    <select
                      value={regionFilter}
                      onChange={(e) => setRegionFilter(e.target.value)}
                      style={{
                        padding: "8px",
                        borderRadius: "8px",
                        border: "1px solid #e5e7eb",
                        marginLeft: "10px",
                      }}
                    >
                      <option value="all">All Regions</option>
                      <option value="north">North</option>
                      <option value="east">East</option>
                      <option value="west">West</option>
                      <option value="pickup">Pickup</option>
                      <option value="supermarket">Supermarket</option>
                    </select>
                  </div>
                </>
              )}
              {isDriver && regionFilter === "all" ? (
                <p className="text-gray-600">Please select a route</p>
              ) : (isDriver ? list : visibleList).length === 0 ? (
                <p className="text-gray-500">No deliveries</p>
              ) : filteredDeliveries.length === 0 ? (
                <p className="text-gray-500">No deliveries match this filter.</p>
              ) : (
                <div>
                  {filteredDeliveries.map((d) => {
                    const schedLabel = formatDeliveryDateDisplay(d.deliveryDate);
                    const signedRow = isV3ClientSigned(d);
                    const plannedFormatted = formatDate(d.plannedDate);
                    const isCompletedDelivery = d.status === "completed" || d.status === "signed";
                    const isExpanded = !!expandedItems[d.id];
                    return (
                      <div
                        key={d.id}
                        className="flex flex-col gap-3"
                        style={{
                          background: "#ffffff",
                          borderRadius: "12px",
                          padding: "16px",
                          boxShadow: "0 6px 16px rgba(0,0,0,0.06)",
                          marginBottom: "10px",
                          transition: "0.2s",
                          borderLeft: signedRow
                            ? "5px solid #16a34a"
                            : "5px solid #ea580c",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = "scale(1.01)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = "scale(1)";
                        }}
                      >
                        {isCompletedDelivery && (
                          <div
                            onClick={() => toggleItem(d.id)}
                            style={{
                              cursor: "pointer",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <strong>
                              {(d.invoice || "No Invoice")} -{" "}
                              {d.client ||
                                (d as { clientName?: string }).clientName ||
                                "No client"}
                            </strong>
                            <span>{isExpanded ? "▼" : "▶"}</span>
                          </div>
                        )}

                        {(!isCompletedDelivery || isExpanded) && (
                          <div style={isCompletedDelivery ? { marginTop: "10px" } : undefined}>
                            <div className="text-sm flex-1 min-w-0">
                              {isDriver ? (
                                <>
                          <div style={{ fontWeight: 600 }}>{d.invoice || "No Invoice"}</div>
                          <div style={{ fontSize: "14px", color: "#555" }}>{d.client || "-"}</div>
                          <div style={{ marginTop: "10px" }}>
                            Status: {d.status?.toUpperCase() || "READY"}
                          </div>
                          {isLogidisDelivery(d) && (
                            <div
                              style={{
                                marginTop: "12px",
                                paddingTop: "12px",
                                borderTop: "1px solid #e5e7eb",
                              }}
                            >
                              <label className="block text-sm text-gray-600 mb-1">
                                Delivery date
                              </label>
                              <input
                                type="date"
                                value={logidisDateInputValue(d)}
                                onChange={(e) =>
                                  void handleLogidisDeliveryDateChange(d, e.target.value)
                                }
                                disabled={signedRow}
                                className="w-full max-w-xs border border-gray-300 rounded px-2 py-1 text-sm"
                              />
                              <div style={{ marginTop: "8px", fontSize: "13px" }}>
                                Proof:{" "}
                                {d.logidisPhotoUrl ? "✅ Uploaded" : "🟠 Awaiting Proof"}
                              </div>
                              <div
                                style={{
                                  marginTop: "8px",
                                  display: "flex",
                                  flexWrap: "wrap",
                                  gap: "10px",
                                  alignItems: "center",
                                }}
                              >
                                <label className="text-sm text-blue-700 cursor-pointer">
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    disabled={signedRow || logidisUploadingId === d.id}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) void handleLogidisUpload(d, f);
                                      e.target.value = "";
                                    }}
                                  />
                                  <span style={{ textDecoration: "underline" }}>Upload photo</span>
                                </label>
                                <label className="text-sm text-blue-700 cursor-pointer">
                                  <input
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    className="hidden"
                                    disabled={signedRow || logidisUploadingId === d.id}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f) void handleLogidisUpload(d, f);
                                      e.target.value = "";
                                    }}
                                  />
                                  <span style={{ textDecoration: "underline" }}>Camera</span>
                                </label>
                                {logidisUploadingId === d.id && (
                                  <span className="text-gray-500 text-sm">Uploading…</span>
                                )}
                              </div>
                            </div>
                          )}
                                </>
                              ) : isLogidisDelivery(d) ? (
                                <>
                          <div
                            className="flex flex-wrap items-start justify-between gap-2"
                            style={{ marginBottom: "10px" }}
                          >
                            <div style={{ fontWeight: "bold", fontSize: "15px" }}>
                              {d.invoice || "No Invoice"}
                            </div>
                            <span
                              style={{
                                color: signedRow ? "#16a34a" : "#ea580c",
                                fontWeight: "bold",
                                flexShrink: 0,
                                fontSize: "13px",
                              }}
                            >
                              {d.status?.toUpperCase() ?? "-"}
                            </span>
                          </div>
                          <div
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#6b7280",
                              letterSpacing: "0.03em",
                              marginBottom: "4px",
                            }}
                          >
                            CLIENT NAME:
                          </div>
                          <div
                            className="text-gray-800"
                            style={{ fontSize: "14px", marginBottom: "10px" }}
                          >
                            {d.client || "-"}
                          </div>
                          <div style={{ fontSize: "13px", color: "#374151", marginBottom: "12px" }}>
                            📍 Region: {d.region || "-"} · Logidis (photo proof)
                          </div>
                          <label className="block text-sm text-gray-600 mb-1">Delivery date</label>
                          <input
                            type="date"
                            value={logidisDateInputValue(d)}
                            onChange={(e) =>
                              void handleLogidisDeliveryDateChange(d, e.target.value)
                            }
                            disabled={signedRow}
                            className="w-full max-w-xs border border-gray-300 rounded px-2 py-1 text-sm"
                          />
                          <div style={{ marginTop: "8px", fontSize: "13px" }}>
                            Proof: {d.logidisPhotoUrl ? "✅ Uploaded" : "🟠 Awaiting Proof"}
                          </div>
                          <div
                            style={{
                              marginTop: "8px",
                              display: "flex",
                              flexWrap: "wrap",
                              gap: "10px",
                              alignItems: "center",
                            }}
                          >
                            <label className="text-sm text-blue-700 cursor-pointer">
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                disabled={signedRow || logidisUploadingId === d.id}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleLogidisUpload(d, f);
                                  e.target.value = "";
                                }}
                              />
                              <span style={{ textDecoration: "underline" }}>Upload photo</span>
                            </label>
                            <label className="text-sm text-blue-700 cursor-pointer">
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                disabled={signedRow || logidisUploadingId === d.id}
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleLogidisUpload(d, f);
                                  e.target.value = "";
                                }}
                              />
                              <span style={{ textDecoration: "underline" }}>Camera</span>
                            </label>
                            {logidisUploadingId === d.id && (
                              <span className="text-gray-500 text-sm">Uploading…</span>
                            )}
                          </div>
                                </>
                              ) : (
                                <>
                          <div
                            className="flex flex-wrap items-start justify-between gap-2"
                            style={{ marginBottom: "10px" }}
                          >
                            <div style={{ fontWeight: "bold", fontSize: "15px" }}>
                              {d.invoice || "No Invoice"}
                            </div>
                            <span
                              style={{
                                color: signedRow ? "#16a34a" : "#ea580c",
                                fontWeight: "bold",
                                flexShrink: 0,
                                fontSize: "13px",
                              }}
                            >
                              {d.status?.toUpperCase() ?? "-"}
                            </span>
                          </div>

                          <div
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#6b7280",
                              letterSpacing: "0.03em",
                              marginBottom: "4px",
                            }}
                          >
                            CLIENT NAME:
                          </div>
                          <div className="text-gray-800" style={{ fontSize: "14px", marginBottom: "14px" }}>
                            {d.client || "-"}
                          </div>

                          <div
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#6b7280",
                              letterSpacing: "0.03em",
                              marginBottom: "4px",
                            }}
                          >
                            SECTION: DELIVERY INFO
                          </div>
                          <div
                            style={{
                              fontSize: "14px",
                              fontWeight: 600,
                              color: "#111827",
                              marginBottom: "8px",
                            }}
                          >
                            DELIVERY INFO
                          </div>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "6px",
                              fontSize: "13px",
                              color: "#374151",
                              marginBottom: "14px",
                            }}
                          >
                            <div>
                              📍 Region: {d.region || "-"}
                            </div>
                            <div>
                              📅 Planned:{" "}
                              {plannedFormatted !== "-" ? plannedFormatted : schedLabel || "-"}
                            </div>
                            <div>🧾 Uploaded: {formatDate(d.createdAt)}</div>
                          </div>

                          <div
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#6b7280",
                              letterSpacing: "0.03em",
                              marginBottom: "4px",
                            }}
                          >
                            SECTION: SIGNATURES
                          </div>
                          <div
                            style={{
                              fontSize: "14px",
                              fontWeight: 600,
                              color: "#111827",
                              marginBottom: "8px",
                            }}
                          >
                            SIGNATURES
                          </div>
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "6px",
                              fontSize: "13px",
                              color: "#374151",
                            }}
                          >
                            <div>✍️ OPS: {formatDate(d.opsSignedAt)}</div>
                            <div>✍️ Client: {formatDate(d.clientSignedAt)}</div>
                          </div>
                                </>
                              )}
                            </div>

                            <div
                              className="flex flex-wrap gap-2"
                              style={{
                                borderTop: "1px solid #e5e7eb",
                                paddingTop: "14px",
                                marginTop: "8px",
                              }}
                            >
                              {isDriver ? (
                                <>
                                  <div style={{ display: "flex", gap: "10px" }}>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenPdf(resolveV3FileUrl(d))}
                                      style={{
                                        background: "#e5e7eb",
                                        padding: "8px 12px",
                                        borderRadius: "6px",
                                      }}
                                    >
                                      Open PDF
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleDownload(
                                          resolveV3FileUrl(d),
                                          d.invoice,
                                          d.client
                                        )
                                      }
                                      style={{
                                        background: "#2563eb",
                                        color: "white",
                                        padding: "8px 12px",
                                        borderRadius: "6px",
                                      }}
                                    >
                                      Download PDF
                                    </button>
                                  </div>
                          {!isLogidisDelivery(d) && (d.status === "ready" || signedRow) && (
                            <button
                              type="button"
                              disabled={signedRow}
                              style={{
                                backgroundColor: signedRow ? "#ccc" : "#16a34a",
                                color: "white",
                                cursor: signedRow ? "not-allowed" : "pointer",
                                borderRadius: "8px",
                                padding: "6px 12px",
                                fontSize: "13px",
                                border: "none",
                                fontWeight: 500,
                              }}
                              onClick={() => {
                                if (signedRow) {
                                  alert("Already signed");
                                  return;
                                }
                                openClientSignModal(d);
                              }}
                            >
                              {signedRow ? "SIGNED" : "Sign Client"}
                            </button>
                          )}
                                </>
                              ) : (
                                <>
                                  <div style={{ display: "flex", gap: "10px" }}>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenPdf(resolveV3FileUrl(d))}
                                      style={{
                                        background: "#e5e7eb",
                                        padding: "8px 12px",
                                        borderRadius: "6px",
                                      }}
                                    >
                                      Open PDF
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleDownload(
                                          resolveV3FileUrl(d),
                                          d.invoice,
                                          d.client
                                        )
                                      }
                                      style={{
                                        background: "#2563eb",
                                        color: "white",
                                        padding: "8px 12px",
                                        borderRadius: "6px",
                                      }}
                                    >
                                      Download PDF
                                    </button>
                                  </div>
                          {d.status === "new" && role !== "driver" && !isLogidisDelivery(d) && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isV3ClientSigned(d)) {
                                  alert("Cannot modify a signed delivery");
                                  return;
                                }
                                setSigning(d);
                                setSignType("ops");
                              }}
                              style={{
                                borderRadius: "8px",
                                padding: "6px 12px",
                                fontSize: "13px",
                                cursor: "pointer",
                                background: "#2563eb",
                                color: "white",
                                border: "none",
                              }}
                            >
                              Sign OPS
                            </button>
                          )}
                          {!isLogidisDelivery(d) && (d.status === "ready" || signedRow) && (
                            <button
                              type="button"
                              disabled={signedRow}
                              style={{
                                backgroundColor: signedRow ? "#ccc" : "#16a34a",
                                color: "white",
                                cursor: signedRow ? "not-allowed" : "pointer",
                                borderRadius: "8px",
                                padding: "6px 12px",
                                fontSize: "13px",
                                border: "none",
                                fontWeight: 500,
                              }}
                              onClick={() => {
                                if (signedRow) {
                                  alert("Already signed");
                                  return;
                                }
                                openClientSignModal(d);
                              }}
                            >
                              {signedRow ? "SIGNED" : "Sign Client"}
                            </button>
                          )}
                          {normalizeRole(role) !== "driver" && !isV3ClientSigned(d) && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(d)}
                              style={{
                                borderRadius: "8px",
                                padding: "6px 12px",
                                fontSize: "13px",
                                cursor: "pointer",
                                background: "#dc2626",
                                color: "white",
                                border: "none",
                              }}
                            >
                              Delete
                            </button>
                          )}
                                </>
                              )}
                            </div>
                          </div>
                        )}
                  </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {signing && signType && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-lg bg-white p-4 space-y-3 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-medium">
              {signType === "ops" ? "OPS Signature" : "Client Signature"}
            </h3>
            <p className="text-sm text-gray-600">
              {signing.invoice} - {signing.client}
            </p>

            {signType === "ops" ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={preparedBy}
                  onChange={(e) => setPreparedBy(e.target.value)}
                  placeholder="Prepared by"
                  className="w-full border border-gray-300 rounded px-3 py-2"
                />
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Delivery date</label>
                  <input
                    type="date"
                    value={opsDeliveryDate}
                    onChange={(e) => setOpsDeliveryDate(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2"
                  />
                </div>
              </div>
            ) : (
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Client name"
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
            )}

            {signType === "ops" &&
              (() => {
                const s = signing as DeliveryV3 & Record<string, unknown>;
                const urlStr = resolveV3FileUrl(s);
                return renderClientStylePreview(urlStr);
              })()}

            {signType === "client" &&
              (() => {
                const s = signing as DeliveryV3 & Record<string, unknown>;
                const pdfUrl = resolveV3FileUrl(s);
                const isAndroid = /Android/i.test(navigator.userAgent);
                const googleViewerUrl = `https://docs.google.com/gview?url=${encodeURIComponent(pdfUrl)}&embedded=true`;
                const safePdfUrl = isAndroid ? googleViewerUrl : pdfUrl;
                return (
                  <div
                    style={{
                      width: "100%",
                      height: "400px",
                      border: "1px solid #ddd",
                      borderRadius: "8px",
                      overflow: "hidden",
                    }}
                  >
                      {pdfUrl ? (
                        <iframe
                          src={safePdfUrl}
                          width="100%"
                          height="100%"
                          style={{ border: "none" }}
                        />
                      ) : (
                        <div style={{ textAlign: "center", padding: "20px", color: "#999" }}>
                          No document available
                        </div>
                      )}
                  </div>
                );
              })()}

            {signType === "client" && isLogidisRegion(signing) ? (
              <div className="space-y-1">
                <label className="block text-sm text-gray-600">Signed photo (Logidis)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLogidisPhoto(e.target.files?.[0] ?? null)}
                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                />
                {logidisPhoto && (
                  <div className="mt-2 rounded border border-gray-200 overflow-hidden bg-gray-50">
                    <img
                      src={URL.createObjectURL(logidisPhoto)}
                      alt="Preview"
                      className="max-h-40 w-full object-contain"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="border border-gray-300 rounded h-40 bg-white">
                <canvas ref={canvasRef} className="w-full h-full touch-none" />
              </div>
            )}

            <div className="flex gap-2 justify-end">
              {!(signType === "client" && isLogidisRegion(signing)) && (
                <button
                  type="button"
                  className="px-3 py-1 bg-gray-500 text-white rounded"
                  onClick={() => signatureRef.current?.clear?.()}
                >
                  Clear Signature
                </button>
              )}
              <button
                type="button"
                onClick={resetSignModal}
                disabled={savingSign}
                className="px-3 py-1.5 rounded border border-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSaveSignature()}
                disabled={savingSign}
                className="px-3 py-1.5 rounded bg-blue-600 text-white disabled:opacity-50"
              >
                {savingSign ? "Saving..." : "Save Signature"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
