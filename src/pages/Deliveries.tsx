import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { auth, db, functions, storage } from "../firebase/firebaseConfig";
import { onAuthStateChanged } from "firebase/auth";
import {
  arrayUnion,
  collection,
  addDoc,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  query,
  where,
  getDocs,
  writeBatch,
  limit,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  ref,
  getBytes,
  getDownloadURL,
  uploadBytes,
  deleteObject,
  type FirebaseStorage,
} from "firebase/storage";
import {
  canDeleteOrArchiveDeliveries,
  isDeliveryAnalyticsAdmin,
  isMerchandisingRole,
  normalizeRole,
} from "../utils/userRole";
import { hasRole } from "../utils/permissions";
import { formatPlannedDate } from "../utils/deliveryPdfLabels";
import {
  deliveryDriverGroupId,
  deliveryMatchesStaffDriverFilter,
  deliverySendToCIM,
  deliverySignedAtMs,
  firestoreToMillis,
  isSupermarketRegion,
  listDriverUsers,
  localDateKeyFromMs,
  resolvedDeliveryDriverName,
  resolveDeliveryStoragePath,
} from "../utils/deliveryFirestore";
import {
  firestoreLikeToDate,
  formatFirestoreDateTime,
  plannedDeliveryDateToYyyyMmDd,
} from "../utils/formatFirestoreDisplay";
import SignModalPdfViewer from "../components/SignModalPdfViewer";
import InlineSpinner from "../components/InlineSpinner";
import { isLikelyCIMClient } from "../utils/deliveryCim";
import { formatInvoiceDateFolder } from "../utils/deliveryInvoiceDate";
import {
  GENERIC_TRY_AGAIN_MESSAGE,
  SUBMIT_ERROR_BUTTON_LOCK_MS,
} from "../utils/userFacingErrors";
import JSZip from "jszip";
import { saveAs } from "file-saver";

function logPdfUploadMetadata(
  context: string,
  metadata: { contentType?: string; contentDisposition?: string; fullPath?: string }
): void {
  console.log(`[Deliveries PDF upload: ${context}] metadata applied:`, {
    contentType: metadata.contentType,
    contentDisposition: metadata.contentDisposition,
    fullPath: metadata.fullPath,
  });
}

function deliveryAttemptSortKey(d: { deliveryAttemptStatus?: string }): number {
  return d.deliveryAttemptStatus === "not_available" ? 1 : 0;
}

function deliveryMatchesSearch(d: any, search: string): boolean {
  const q = (search || "").toLowerCase().trim();
  if (!q) return true;

  const invoice = String(d.invoice || "").toLowerCase();
  const client = String(d.client || "").toLowerCase();

  return invoice.includes(q) || client.includes(q);
}

/** Driver list: match doc region to selected region (supermarket / supermarkets alias). */
function deliveryDocRegionMatchesDriverSelection(
  docRegion: unknown,
  selectedRegion: string
): boolean {
  const normalize = (r: unknown) => String(r ?? "").toLowerCase().trim();
  const nr = normalize(docRegion);
  const ns = normalize(selectedRegion);
  return (
    nr === ns ||
    (nr === "supermarkets" && ns === "supermarket")
  );
}

function formatDeliveryAttemptTime(ts: unknown): string {
  const date = firestoreLikeToDate(ts);
  if (!date) return "";
  return date.toLocaleString("en-GB", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

/** Supermarket planned line: string YYYY-MM-DD via label helper, or timestamp → locale string. */
function formatPlannedDeliveryDisplay(val: unknown): string {
  if (val == null || val === "") return "—";
  if (typeof val === "string") {
    const s = val.trim();
    if (!s) return "—";
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      try {
        return formatPlannedDate(s);
      } catch {
        return s;
      }
    }
    return s;
  }
  const d = firestoreLikeToDate(val);
  return d
    ? d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })
    : "—";
}

/** Completed-tab group header from YYYY-MM-DD (or `unknown`). */
function formatCompletedGroupHeaderLabel(dateKey: string): string {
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

function supermarketPlannedDateKey(d: {
  region?: unknown;
  plannedDeliveryDate?: unknown;
}): string | null {
  if (!isSupermarketRegion(String(d.region ?? ""))) return null;
  const s =
    typeof d.plannedDeliveryDate === "string"
      ? d.plannedDeliveryDate.trim()
      : "";
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  return s;
}

function supermarketPlannedSortMs(d: {
  region?: unknown;
  plannedDeliveryDate?: unknown;
}): number {
  const k = supermarketPlannedDateKey(d);
  if (!k) return 0;
  const t = new Date(`${k}T12:00:00`).getTime();
  return Number.isFinite(t) ? t : 0;
}

/** List + modal: only the upload `client` string — never signer/legacy name fields. */
function cleanDeliveryClient(d: { client?: unknown }): string {
  const c = d.client;
  return typeof c === "string" ? c : "";
}

function canvasHasInk(canvas: HTMLCanvasElement): boolean {
  return canvas.toDataURL("image/png").length > 1400;
}

async function canvasToBlobSafe(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    let resolved = false;

    try {
      canvas.toBlob((blob) => {
        if (blob && !resolved) {
          resolved = true;
          resolve(blob);
        }
      }, "image/png", 1.0);

      setTimeout(() => {
        if (resolved) return;

        try {
          const dataUrl = canvas.toDataURL("image/png");
          fetch(dataUrl)
            .then((res) => res.blob())
            .then((blob) => {
              resolved = true;
              resolve(blob);
            })
            .catch(reject);
        } catch (e) {
          reject(e);
        }
      }, 1000);
    } catch (e) {
      reject(e);
    }
  });
}

/** PNG bytes from the pad canvas (transparent background, no white fill). */
async function exportSignaturePngUint8ForPdf(
  canvas: HTMLCanvasElement
): Promise<Uint8Array> {
  if (canvas.width <= 0 || canvas.height <= 0) {
    throw new Error("Signature capture failed");
  }

  const blob = await canvasToBlobSafe(canvas);

  console.log("Signature blob size:", blob.size);

  if (!blob || blob.size === 0) {
    throw new Error("Invalid signature blob");
  }

  const buf = await new Promise<ArrayBuffer>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const result = r.result;
      if (result instanceof ArrayBuffer) resolve(result);
      else reject(new Error("Signature capture failed"));
    };
    r.onerror = () => reject(new Error("Signature capture failed"));
    r.readAsArrayBuffer(blob);
  });
  return new Uint8Array(buf);
}

/** Reject non-HTTPS URLs so we never pass a Storage path into <img> or Firestore display fields. */
function httpsDownloadUrlOrEmpty(url: string, label: string): string {
  const t = (url || "").trim();
  if (!t) {
    console.warn(`[Deliveries] ${label}: empty URL after getDownloadURL`);
    return "";
  }
  if (!/^https:\/\//i.test(t)) {
    console.error(
      `[Deliveries] ${label}: expected full HTTPS URL after getDownloadURL, got:`,
      t
    );
    return "";
  }
  console.log(`[Deliveries] ${label} — signatureImageSrc (HTTPS):`, t);
  return t;
}

function requireHttpsDownloadUrl(url: string, label: string): string {
  const t = (url || "").trim();
  if (!t) {
    throw new Error(`${label}: empty download URL`);
  }
  if (!/^https:\/\//i.test(t)) {
    throw new Error(`${label}: expected HTTPS download URL, got "${t}"`);
  }
  return t;
}

/** Default 15s; pass e.g. `120000` for large PDF `getBytes`. */
/** Pass the raw Promise only — never `await` the work before calling this (or the timeout never races correctly). */
function withTimeout<T>(
  promise: Promise<T>,
  label: string,
  ms = 15000
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(label ? `${label}: Operation timeout` : "Operation timeout"));
    }, ms);

    promise
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function safeGetDownloadURL(
  storageRef: Parameters<typeof getDownloadURL>[0]
): Promise<string> {
  return new Promise((resolve, reject) => {
    console.log("WAITING FOR URL...");

    const timer = setTimeout(() => {
      reject(new Error("getDownloadURL timeout"));
    }, 10000);

    getDownloadURL(storageRef)
      .then((url) => {
        clearTimeout(timer);
        console.log("URL RECEIVED:", url);
        resolve(url);
      })
      .catch((e) => {
        clearTimeout(timer);
        reject(e);
      });
  });
}

/**
 * Firebase `uploadBytes` does not accept AbortSignal; per-attempt timeout uses `withTimeout`.
 */
async function uploadWithRetry(
  storageRef: ReturnType<typeof ref>,
  data: Blob | Uint8Array | ArrayBuffer,
  metadata?: { contentType?: string; contentDisposition?: string }
): Promise<void> {
  const MAX_RETRIES = 3;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      console.log(`Upload attempt ${attempt}...`);

      await withTimeout(
        uploadBytes(storageRef, data, metadata),
        "UPLOAD_BYTES",
        15000
      );

      console.log("Upload success");
      return;
    } catch (error: any) {
      clearTimeout(timeout);

      console.error("FULL upload error:", error);

      const codePart =
        typeof error?.code === "string" && error.code.trim()
          ? error.code.trim()
          : "";
      const msgPart =
        typeof error?.message === "string" && error.message.trim()
          ? error.message.trim()
          : "";
      const message =
        [codePart, msgPart].filter(Boolean).join(" — ") ||
        (() => {
          try {
            return JSON.stringify(error);
          } catch {
            return String(error);
          }
        })();

      console.error("Parsed error:", message);

      if (attempt === MAX_RETRIES) {
        throw new Error("Upload failed: " + message);
      }

      const delay = 1500 * attempt;
      console.warn(`Retrying in ${delay}ms...`);
      await new Promise((res) => setTimeout(res, delay));
    }
  }
}

const CLIENT_SIGN_LOCAL_STORAGE_KEY = "deliveryClientSignSession_v1";
const CLIENT_SIGN_LS_TTL_MS = 12 * 60 * 60 * 1000;

type PostClientSignView = {
  pdfUrl: string;
  /** Legacy localStorage only; signatures are embedded in `pdfUrl`. */
  signatureImgUrl?: string;
  clientName: string;
  signedAtLabel: string;
  signedAtMs: number;
  deliveryId: string;
  invoice: string;
  clientLabel: string;
};

/** Open PDF in a new tab; same-tab fallback if the popup is blocked. */
function openPdfUrl(url: string): void {
  const trimmed = url.trim();
  if (!trimmed) return;
  const newWin = window.open(trimmed, "_blank", "noopener,noreferrer");
  if (newWin == null) {
    window.location.href = trimmed;
  }
}

function firstNonEmptyTrimmed(...values: unknown[]): string {
  for (const v of values) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

/** Single source of truth: prefer `fileUrl`, then legacy `fileUrl1`. */
function deliveryStoredPdfUrl(d: unknown): string {
  const o = d as { fileUrl?: unknown; fileUrl1?: unknown } | null | undefined;
  const url = o?.fileUrl || o?.fileUrl1;
  return url && String(url).trim() ? String(url).trim() : "";
}

const embedDeliverySignatureFn = httpsCallable(functions, "embedDeliverySignature");

function pngUint8ToBase64(u8: Uint8Array): string {
  let s = "";
  for (let i = 0; i < u8.length; i++) {
    s += String.fromCharCode(u8[i]!);
  }
  return btoa(s);
}

/** CIM manual send: open PDF in a new tab (no fallback — avoids duplicate open logic). */
function openCimPdfTab(url: string): void {
  const t = url.trim();
  if (!t) return;
  window.open(t, "_blank", "noopener,noreferrer");
}

/** Best-effort Storage delete; never throws (missing object is OK). */
async function safeDeleteObjectPath(
  storage: FirebaseStorage,
  fullPath: string
): Promise<void> {
  try {
    await deleteObject(ref(storage, fullPath));
  } catch {
    // object-not-found or already removed — ignore
  }
}

const DELIVERY_REGION_OPTIONS: { value: string; label: string }[] = [
  { value: "north", label: "North" },
  { value: "west", label: "West" },
  { value: "east", label: "East" },
  { value: "supermarket", label: "Supermarkets" },
  { value: "pickup", label: "Pickup" },
];

type DeliveriesProps = { role?: string | null };

export default function Deliveries({ role }: DeliveriesProps) {
  console.log("RENDER deliveries page");

  const isDriver = hasRole({ role }, ["driver"]);
  const isMerchandising = isMerchandisingRole(role ?? "");
  const staffCanMutateDeliveries = !isDriver && !isMerchandising;
  const canDestroyDelivery = canDeleteOrArchiveDeliveries(role ?? "");
  const showDeliveryAnalytics = isDeliveryAnalyticsAdmin(role ?? "");
  const [region, setRegion] = useState("north");
  const [deliveries, setDeliveries] = useState<any[] | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [preparedBy, setPreparedBy] = useState("");
  const [signingDelivery, setSigningDelivery] = useState<any>(null);
  const [signMode, setSignMode] = useState<"ops" | "client" | null>(null);
  const [savingSignature, setSavingSignature] = useState(false);
  const [opsSignedInfo, setOpsSignedInfo] = useState<{
    name: string;
    time: number;
  } | null>(null);
  const [recordingNotAvailableId, setRecordingNotAvailableId] = useState<
    string | null
  >(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [pendingDeleteIds, setPendingDeleteIds] = useState(
    () => new Set<string>()
  );
  const [search, setSearch] = useState("");
  const [isCIM, setIsCIM] = useState(false);
  /** Supermarket region: planned date at ops sign; YYYY-MM-DD */
  const [opsSignDeliveryDateStr, setOpsSignDeliveryDateStr] = useState("");
  const [showCIMOnly, setShowCIMOnly] = useState(false);
  const [staffFilterDriver, setStaffFilterDriver] = useState("");
  const [staffFilterDate, setStaffFilterDate] = useState("");
  const [staffFilterDateEnd, setStaffFilterDateEnd] = useState("");
  const [deliveryListCap, setDeliveryListCap] = useState(120);
  const [whGroupBy, setWhGroupBy] = useState<"date" | "driver">("date");
  const [whSearch, setWhSearch] = useState("");
  const [whOpenKeys, setWhOpenKeys] = useState<Record<string, boolean>>({});
  const [bulkExtractDate, setBulkExtractDate] = useState("");
  const [bulkExtractRunning, setBulkExtractRunning] = useState(false);
  const [staffFilterStatus, setStaffFilterStatus] = useState("");
  /** Driver Firestore query page size (scoped queries + load more). */
  const [driverQueryLimit, setDriverQueryLimit] = useState(50);
  const [opsListTab, setOpsListTab] = useState<
    "pending" | "inProgress" | "completed" | "myRegion"
  >("pending");
  const [signingClientName, setSigningClientName] = useState("");
  const [signFieldErrors, setSignFieldErrors] = useState<{
    clientName?: boolean;
  }>({});
  /** Driver: after client sign, delivery drops off list — keep modal open with this URL for View PDF. */
  const [postClientSignView, setPostClientSignView] =
    useState<PostClientSignView | null>(null);
  const [deliverySuccessBanner, setDeliverySuccessBanner] = useState<
    string | null
  >(null);
  const [signatureSaveError, setSignatureSaveError] = useState<string | null>(
    null
  );
  const [signatureSaveButtonLock, setSignatureSaveButtonLock] =
    useState(false);
  const signatureSaveErrorLockTimerRef = useRef<number | null>(null);
  const [debugLogs, setDebugLogs] = useState<string[]>([]);

  function log(msg: string) {
    console.log(msg);
    setDebugLogs((prev) => [...prev, msg]);
  }

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigCanvasRef = useRef<{
    isEmpty: () => boolean;
    toDataURL: (type?: string) => string;
  } | null>(null);

  const bindSignatureCanvas = useCallback((el: HTMLCanvasElement | null) => {
    canvasRef.current = el;
    sigCanvasRef.current = el
      ? {
          isEmpty: () => !canvasHasInk(el),
          toDataURL: (type?: string) => el.toDataURL(type ?? "image/png"),
        }
      : null;
  }, []);
  const signatureSuccessTimerRef = useRef<number | null>(null);
  const clientSignLsRestoreRef = useRef(false);

  const startSignatureSaveErrorLock = useCallback(() => {
    if (signatureSaveErrorLockTimerRef.current != null) {
      window.clearTimeout(signatureSaveErrorLockTimerRef.current);
    }
    setSignatureSaveButtonLock(true);
    signatureSaveErrorLockTimerRef.current = window.setTimeout(() => {
      signatureSaveErrorLockTimerRef.current = null;
      setSignatureSaveButtonLock(false);
    }, SUBMIT_ERROR_BUTTON_LOCK_MS);
  }, []);

  const clearSignatureSuccessTimer = () => {
    if (signatureSuccessTimerRef.current != null) {
      window.clearTimeout(signatureSuccessTimerRef.current);
      signatureSuccessTimerRef.current = null;
    }
  };

  /** Storage object path for sign modal (client-only: getBytes → blob preview). */
  const filePath = useMemo(() => {
    if (!signingDelivery?.id || !signMode) return "";
    const latest = (deliveries ?? []).find((d) => d?.id === signingDelivery.id);
    return resolveDeliveryStoragePath(latest) ?? "";
  }, [signingDelivery?.id, signMode, deliveries]);

  /** Firebase download URL for Google Docs embed (tablets); blob preview alone is not embeddable. */
  const signModalPublicPdfUrl = useMemo(() => {
    if (!signingDelivery?.id) return "";
    const latest = (deliveries ?? []).find((d) => d?.id === signingDelivery.id);
    return firstNonEmptyTrimmed(
      deliveryStoredPdfUrl(latest),
      latest?.previewUrl
    );
  }, [signingDelivery?.id, deliveries]);

  /** Embedded PDFs: preview uses `fileUrl` HTTPS only (no separate getBytes preview). */
  const signModalHasPdfPreview = useMemo(
    () => Boolean(signModalPublicPdfUrl.trim()),
    [signModalPublicPdfUrl]
  );

  const isSignModalOpen = Boolean(signingDelivery && signMode);
  useEffect(() => {
    if (isSignModalOpen) {
      setSigningClientName("");
      setSignatureSaveError(null);
      if (signatureSaveErrorLockTimerRef.current != null) {
        window.clearTimeout(signatureSaveErrorLockTimerRef.current);
        signatureSaveErrorLockTimerRef.current = null;
      }
      setSignatureSaveButtonLock(false);
    }
  }, [isSignModalOpen]);

  useEffect(() => {
    return () => {
      if (signatureSaveErrorLockTimerRef.current != null) {
        window.clearTimeout(signatureSaveErrorLockTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setPendingDeleteIds((prev) => {
      if (prev.size === 0) return prev;
      const idsOnServer = new Set(
        (deliveries ?? []).map((d) => d?.id).filter(Boolean) as string[]
      );
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (idsOnServer.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [deliveries]);

  /* ================= FETCH ================= */
  useEffect(() => {
    if (!isDriver) {
      const unsub = onSnapshot(collection(db, "deliveries"), (snap) => {
        const data: any[] = [];
        snap.forEach((d) => data.push({ id: d.id, ...d.data() }));
        setDeliveries(data);
      });
      return () => unsub();
    }

    const partByKey: Record<string, any[]> = {};
    const mergeDriverDeliveries = () => {
      const map = new Map<string, any>();
      for (const rows of Object.values(partByKey)) {
        for (const row of rows) {
          map.set(row.id, row);
        }
      }
      setDeliveries([...map.values()]);
    };

    const unsubs: Array<() => void> = [];
    let cancelled = false;

    const startDriverListeners = (uid: string | null) => {
      unsubs.forEach((u) => u());
      unsubs.length = 0;
      for (const k of Object.keys(partByKey)) delete partByKey[k];
      mergeDriverDeliveries();

      if (!uid) {
        setDeliveries([]);
        return;
      }

      const lim = driverQueryLimit;
      const statusIn = ["assigned", "ready", "in_progress"];

      const setPart = (key: string, snap: { docs: { id: string; data: () => any }[] }) => {
        partByKey[key] = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        mergeDriverDeliveries();
      };

      unsubs.push(
        onSnapshot(
          query(
            collection(db, "deliveries"),
            where("driverId", "==", uid),
            where("status", "in", statusIn),
            limit(lim)
          ),
          (snap) => setPart("byDriver", snap)
        )
      );

      const variants =
        (region || "").toLowerCase().trim() === "supermarket"
          ? ["supermarket", "supermarkets"]
          : [(region || "").toLowerCase().trim()];

      const perRegLimit = Math.max(10, Math.ceil(lim / variants.length));
      variants.forEach((reg) => {
        const key = `reg_${reg}`;
        unsubs.push(
          onSnapshot(
            query(
              collection(db, "deliveries"),
              where("region", "==", reg),
              where("status", "in", statusIn),
              limit(perRegLimit)
            ),
            (snap) => setPart(key, snap)
          )
        );
      });
    };

    const authUnsub = onAuthStateChanged(auth, (user) => {
      if (cancelled) return;
      startDriverListeners(user?.uid ?? null);
    });

    return () => {
      cancelled = true;
      authUnsub();
      unsubs.forEach((u) => u());
    };
  }, [isDriver, region, driverQueryLimit]);

  useEffect(() => {
    const q = query(collection(db, "users"));
    const unsub = onSnapshot(q, (snap) => {
      const usersList = snap.docs.map((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          ...data,
          name:
            (typeof data.name === "string" && data.name.trim()) ||
            (typeof data.displayName === "string" && data.displayName.trim()) ||
            (typeof data.email === "string" && data.email.trim()) ||
            "",
        };
      });
      setUsers(usersList);
    });
    return () => unsub();
  }, []);

  /* ================= SIGN PAD ================= */
  useEffect(() => {
    if (!signingDelivery) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    let drawing = false;

    const getXY = (e: any) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.touches ? e.touches[0].clientX : e.clientX) - r.left,
        y: (e.touches ? e.touches[0].clientY : e.clientY) - r.top,
      };
    };

    const start = (e: any) => {
      drawing = true;
      const { x, y } = getXY(e);
      ctx.beginPath();
      ctx.moveTo(x, y);
    };

    const draw = (e: any) => {
      if (!drawing) return;
      const { x, y } = getXY(e);
      ctx.lineTo(x, y);
      ctx.stroke();
    };

    const stop = () => (drawing = false);

    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stop);
    canvas.addEventListener("touchstart", start);
    canvas.addEventListener("touchmove", draw);
    canvas.addEventListener("touchend", stop);

    return () => {
      canvas.removeEventListener("mousedown", start);
      canvas.removeEventListener("mousemove", draw);
      canvas.removeEventListener("mouseup", stop);
      canvas.removeEventListener("touchstart", start);
      canvas.removeEventListener("touchmove", draw);
      canvas.removeEventListener("touchend", stop);
    };
  }, [signingDelivery]);

  useEffect(() => {
    setSigningDelivery((prev: any) => {
      if (!prev?.id) return prev;
      const latest = (deliveries ?? []).find((d) => d?.id === prev.id);
      if (!latest) return prev;
      return {
        ...prev,
        filePath: resolveDeliveryStoragePath(latest) ?? latest.filePath,
        fileName: latest.fileName ?? prev.fileName,
        status: latest.status ?? prev.status,
        isCIM: latest.isCIM ?? prev.isCIM,
        sentToCIM: latest.sentToCIM ?? prev.sentToCIM,
        cimStatus: latest.cimStatus ?? prev.cimStatus,
      };
    });
  }, [deliveries]);

  useEffect(() => {
    if (signMode !== "ops" || !signingDelivery?.id) return;
    const docData = (deliveries ?? []).find((d) => d?.id === signingDelivery.id);
    if (!docData) return;
    const rawAt = docData.opsSignedAt;
    const opsAtMs =
      typeof rawAt === "number" && Number.isFinite(rawAt)
        ? rawAt
        : firestoreToMillis(rawAt);
    if (docData.opsSignedBy && opsAtMs) {
      setOpsSignedInfo({
        name: String(docData.opsSignedBy),
        time: opsAtMs,
      });
    } else {
      setOpsSignedInfo(null);
    }
  }, [signMode, signingDelivery?.id, deliveries]);

  useEffect(() => {
    if (!deliverySuccessBanner) return;
    const t = window.setTimeout(() => setDeliverySuccessBanner(null), 4000);
    return () => window.clearTimeout(t);
  }, [deliverySuccessBanner]);

  useEffect(() => {
    if (!savingSignature) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [savingSignature]);

  useEffect(() => {
    return () => clearSignatureSuccessTimer();
  }, []);

  const resetSignModal = () => {
    clearSignatureSuccessTimer();
    setPostClientSignView(null);
    try {
      localStorage.removeItem(CLIENT_SIGN_LOCAL_STORAGE_KEY);
    } catch {
      /* private mode / quota */
    }
    setSigningDelivery(null);
    setSignMode(null);
    setPreparedBy("");
    setSigningClientName("");
    setSignFieldErrors({});
    setOpsSignDeliveryDateStr("");
    setOpsSignedInfo(null);
  };
  const isOpsSigned = !!opsSignedInfo;

  /** Save button: label/spinner uses only `savingSignature`; disabled adds form guards. */
  const signatureSaveButtonDisabled = useMemo(
    () =>
      savingSignature ||
      (signMode === "ops" && isOpsSigned) ||
      signatureSaveButtonLock ||
      (signMode === "ops" && !preparedBy) ||
      (signMode === "ops" &&
        isSupermarketRegion(String(signingDelivery?.region ?? "")) &&
        !opsSignDeliveryDateStr.trim()),
    [
      savingSignature,
      signMode,
      isOpsSigned,
      signatureSaveButtonLock,
      preparedBy,
      signingDelivery?.region,
      opsSignDeliveryDateStr,
    ]
  );

  /* ================= UPLOAD ================= */
  /** Staff “Upload PDF” section: new delivery row + Storage path by region/filename. */
  const handleStaffNewDeliveryUpload = async (file: File) => {
    try {
      // Staff upload creates a new delivery only; fileUrl is set via addDoc (no client PDF overwrite).
      const clean = file.name.replace(".pdf", "");
      const parts = clean.split(" - ");
      const invoice = parts[0] || file.name;
      const client = parts[1] || "UNKNOWN";

      if (!isCIM && isLikelyCIMClient(client)) {
        const confirmCIM = confirm(
          "⚠ This client is usually CIM. Are you sure you do not want to send to CIM?"
        );
        if (!confirmCIM) {
          return;
        }
      }

      const storageRef = ref(storage, `deliveries/${region}/${file.name}`);

      const metadata = {
        contentType: "application/pdf",
        contentDisposition: "inline",
      };
      await uploadWithRetry(storageRef, file, metadata);
      logPdfUploadMetadata("initial upload", {
        ...metadata,
        fullPath: storageRef.fullPath,
      });
      const downloadURL = requireHttpsDownloadUrl(
        await safeGetDownloadURL(storageRef),
        "Initial upload fileUrl"
      );

      await addDoc(collection(db, "deliveries"), {
        invoice,
        client,
        clientName: client,
        region,
        status: "new",
        fileUrl: downloadURL,
        fileName: file.name,
        filePath: storageRef.fullPath,
        createdAt: serverTimestamp(),
        deliveryAttemptStatus: "pending",
        attempts: [],
        archived: false,
        storageDeleted: false,
        isCIM,
        sendToCIM: isCIM,
        cimStatus: isCIM ? "pending" : "none",
        ...(isCIM ? { cimExtracted: false } : {}),
        sentToCIM: false,
        cimUploadedAt: null,
      });

      setIsCIM(false);

      alert("✅ Uploaded");
    } catch (err) {
      console.error(err);
      alert("❌ Upload failed");
    }
  };

  /** OPS: replace PDF on an existing delivery doc (`deliveries/{id}/original.pdf`). */
  const handleUpload = async (file: File) => {
    try {
      if (!file) throw new Error("No file selected");
      const docRef = signingDelivery?.id
        ? doc(db, "deliveries", String(signingDelivery.id))
        : null;
      if (!docRef) throw new Error("docRef missing");

      const storagePath = `deliveries/${docRef.id}/original.pdf`;
      const storageRef = ref(storage, storagePath);

      console.log("Uploading to:", storagePath);

      await uploadWithRetry(storageRef, file, {
        contentType: "application/pdf",
      });

      const downloadURL = requireHttpsDownloadUrl(
        await safeGetDownloadURL(storageRef),
        "Replace upload fileUrl"
      );

      if (!downloadURL) throw new Error("No download URL");

      await updateDoc(docRef, {
        fileUrl: downloadURL,
      });

      alert("Upload successful");
    } catch (e: unknown) {
      console.error("UPLOAD ERROR FULL:", e);
      const msg = e instanceof Error ? e.message : String(e);
      alert("Upload failed: " + msg);
    }
  };

  const handleDeleteDelivery = async (d: any) => {
    if (
      !confirm(
        "Delete PDF from cloud storage and permanently remove this delivery? Re-uploading will create a new entry."
      )
    ) {
      return;
    }

    const id = d.id as string;
    setPendingDeleteIds((prev) => new Set(prev).add(id));

    if (signingDelivery?.id === id) {
      resetSignModal();
    }

    const path = resolveDeliveryStoragePath(d);
    if (path) {
      await safeDeleteObjectPath(storage, path);
    }

    try {
      await deleteDoc(doc(db, "deliveries", id));
    } catch (err) {
      console.error(err);
      setPendingDeleteIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      alert("❌ Failed to delete delivery record");
    }
  };

  const handleArchiveDelivery = async (d: any) => {
    if (
      !confirm(
        "Download the PDF to your device, delete it from cloud storage, and mark this delivery as archived? This cannot be undone."
      )
    ) {
      return;
    }
    const path = resolveDeliveryStoragePath(d);
    if (!path) {
      alert("No storage path for this file.");
      return;
    }
    setArchivingId(d.id);
    try {
      const archiveRef = ref(storage, path);
      const rawBuf = await withTimeout(
        getBytes(archiveRef),
        "ARCHIVE_SOURCE_PDF",
        120000
      );
      const raw =
        rawBuf instanceof Uint8Array ? rawBuf : new Uint8Array(rawBuf);
      const blob = new Blob([raw], {
        type: "application/pdf",
      });
      const downloadName =
        (typeof d.fileName === "string" && d.fileName.trim()) ||
        `${d.invoice || "delivery"}.pdf`;
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = downloadName;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);

      await deleteObject(ref(storage, path));

      await updateDoc(doc(db, "deliveries", d.id), {
        archived: true,
        archivedAt: serverTimestamp(),
        storageDeleted: true,
      });

      alert("✅ PDF archived and removed from storage");
    } catch (err: any) {
      console.error(err);
      alert("❌ Archive failed: " + (err?.message || err));
    } finally {
      setArchivingId(null);
    }
  };

  const handleDownloadDeliveryPdf = async (d: any) => {
    const path = resolveDeliveryStoragePath(d);
    const downloadName =
      (typeof d.fileName === "string" && d.fileName.trim()) ||
      `${d.invoice || "delivery"}.pdf`;
    if (!path) {
      const u = deliveryStoredPdfUrl(d);
      if (u) {
        try {
          const a = document.createElement("a");
          a.href = u;
          a.download = downloadName;
          a.rel = "noopener noreferrer";
          a.target = "_blank";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } catch (e) {
          console.error(e);
          openPdfUrl(u);
        }
        return;
      }
      alert("No file available.");
      return;
    }
    setDownloadingId(d.id);
    try {
      const dlRef = ref(storage, path);
      const rawBuf = await withTimeout(
        getBytes(dlRef),
        "DOWNLOAD_SOURCE_PDF",
        120000
      );
      const raw =
        rawBuf instanceof Uint8Array ? rawBuf : new Uint8Array(rawBuf);
      const blob = new Blob([raw], {
        type: "application/pdf",
      });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = downloadName;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (e) {
      console.error(e);
      alert("Download failed.");
    } finally {
      setDownloadingId(null);
    }
  };

  const resolveCimPdfUrl = (delivery: any): string => {
    return firstNonEmptyTrimmed(
      delivery?.pdfUrl,
      deliveryStoredPdfUrl(delivery),
      delivery?.pdfOpenUrl,
      delivery?.pdfHref
    );
  };

  const applyCimSentToFirestore = (id: string) =>
    updateDoc(doc(db, "deliveries", id), {
      cimStatus: "sent",
      sentToCIM: true,
      cimUploadedAt: serverTimestamp(),
    });

  const handleSendToCIM = async (delivery: any) => {
    if (!delivery?.id) return;
    if (delivery.sentToCIM === true) return;
    const id = delivery.id as string;
    try {
      const url = resolveCimPdfUrl(delivery);
      if (url) openCimPdfTab(url);
      await applyCimSentToFirestore(id);
    } catch (err) {
      console.error("CIM send failed:", err);
      try {
        await updateDoc(doc(db, "deliveries", id), { cimStatus: "failed" });
      } catch (e2) {
        console.error(e2);
      }
      alert("Failed to send to CIM");
    }
  };

  const handleRetryCIM = async (delivery: any) => {
    if (!delivery?.id) return;
    const id = delivery.id as string;
    try {
      const url = resolveCimPdfUrl(delivery);
      if (url) openCimPdfTab(url);
      await applyCimSentToFirestore(id);
    } catch (err) {
      console.error("Retry failed:", err);
      alert("Retry failed");
    }
  };

  const handleClientNotAvailable = async (d: any) => {
    if (
      !confirm(
        "Client not available? This delivery stays in the list for a later attempt. Main status will not change."
      )
    ) {
      return;
    }
    const user = auth.currentUser;
    const driverName =
      user?.displayName?.trim() || user?.email || "Unknown";
    setRecordingNotAvailableId(d.id);
    try {
      await updateDoc(doc(db, "deliveries", d.id), {
        deliveryAttemptStatus: "not_available",
        attempts: arrayUnion({
          timestamp: serverTimestamp(),
          driverName,
          result: "not_available",
        }),
      });
    } catch (err) {
      console.error(err);
      alert("❌ Failed to record attempt");
    } finally {
      setRecordingNotAvailableId(null);
    }
  };

  /* ================= SIGN ================= */
  const handleSaveSignature = async () => {
    if (savingSignature) return;
    if (!signingDelivery) return;

    const canvas = canvasRef.current;
    if (signMode === "client") {
      if (!canvasRef.current) {
        alert("Canvas missing");
        return;
      }
    } else if (!canvas) {
      return;
    } else if (!canvasHasInk(canvas)) {
      alert("Please sign in the signature area.");
      return;
    }

    const latestForValidation = (deliveries ?? []).find(
      (d) => d?.id === signingDelivery.id
    );
    if (
      signMode === "ops" &&
      isSupermarketRegion(String(latestForValidation?.region ?? "")) &&
      !opsSignDeliveryDateStr.trim()
    ) {
      alert("Select the planned delivery date for this supermarket delivery.");
      return;
    }

    setSignatureSaveError(null);

    const SAVE_TIMEOUT_MS = 60000;

    const runSignatureSaveWithGlobalTimeout = async (
      run: () => Promise<void>,
      timeoutMs = 15000
    ) => {
      setDebugLogs([]);
      setSavingSignature(true);

      let finished = false;
      const timeout = window.setTimeout(() => {
        if (finished) return;
        console.error("GLOBAL TIMEOUT TRIGGERED");
        clearSignatureSuccessTimer();
        setDeliverySuccessBanner(null);
        alert("Save timeout. Please retry.");
        setSavingSignature(false);
      }, timeoutMs);

      try {
        await run();
        finished = true;
        window.clearTimeout(timeout);
      } catch (e: unknown) {
        console.error("SAVE ERROR:", e);
        log(
          "ERROR: " +
            (e &&
            typeof e === "object" &&
            "message" in e &&
            typeof (e as { message: unknown }).message === "string"
              ? String((e as { message: string }).message)
              : (() => {
                  try {
                    return JSON.stringify(e);
                  } catch {
                    return String(e);
                  }
                })())
        );
        const msg =
          e instanceof Error
            ? e.message
            : e && typeof e === "object" && "message" in e
              ? String((e as { message: unknown }).message)
              : String(e);
        alert("Save failed: " + msg);
      } finally {
        finished = true;
        window.clearTimeout(timeout);

        console.log("END SAVE (SAFE)");

        await new Promise<void>((r) => setTimeout(r, 50));

        setSavingSignature(false);
        requestAnimationFrame(() => {});
      }
    };

    if (signMode === "client") {
      await runSignatureSaveWithGlobalTimeout(async () => {
        try {
          const canvasEl = canvasRef.current;
          if (!canvasEl) return;

          let clientPngBytes: Uint8Array;
          try {
            log("STEP 1: EXPORT START");
            console.log("STEP: SIG_EXPORT START");
            clientPngBytes = await withTimeout(
              exportSignaturePngUint8ForPdf(canvasEl),
              "SIG_EXPORT",
              15000
            );
            log("STEP 1: EXPORT DONE");
            console.log("STEP: SIG_EXPORT DONE");
          } catch (e: unknown) {
            log(
              "ERROR: " +
                (e &&
                typeof e === "object" &&
                "message" in e &&
                typeof (e as { message: unknown }).message === "string"
                  ? String((e as { message: string }).message)
                  : (() => {
                      try {
                        return JSON.stringify(e);
                      } catch {
                        return String(e);
                      }
                    })())
            );
            alert("Signature capture failed");
            return;
          }
          if (clientPngBytes.byteLength < 400) {
            alert("Please sign in the signature area.");
            return;
          }

          const latest = (deliveries ?? []).find(
            (d) => d?.id === signingDelivery.id
          );
          const docRef = doc(db, "deliveries", signingDelivery.id);
          const clientNameInput = signingClientName.trim();

          const sourcePdfUrl = deliveryStoredPdfUrl(latest);
          if (!sourcePdfUrl.trim()) {
            throw new Error("Missing PDF URL (load ops-signed PDF first)");
          }

          console.log("CLIENT: start saving");
          console.log("START SAVE");

          const signedAtMs = Date.now();
          const signedAtLabel = new Date(signedAtMs).toLocaleString("en-GB", {
            dateStyle: "short",
            timeStyle: "short",
          });

          log("STEP 2: EMBED (server)");
          const embedResult = await withTimeout(
            embedDeliverySignatureFn({
              deliveryId: docRef.id,
              fileUrl: sourcePdfUrl,
              signatureImage: pngUint8ToBase64(clientPngBytes),
              type: "client",
              name: clientNameInput,
              date: signedAtLabel,
            }),
            "EMBED_DELIVERY_SIGNATURE",
            120000
          );
          const finalDownloadUrl = requireHttpsDownloadUrl(
            String(
              (embedResult.data as { fileUrl?: unknown })?.fileUrl ?? ""
            ),
            "Client final.pdf fileUrl"
          );

          log("STEP 3: FIRESTORE");
          await withTimeout(
            updateDoc(docRef, {
              status: "completed",
              clientSignedAt: serverTimestamp(),
              clientName: clientNameInput,
              fileUrl: finalDownloadUrl,
            }),
            "FIRESTORE",
            10000
          );

          console.log("CLIENT: done");
          clearSignatureSuccessTimer();
          const postView: PostClientSignView = {
            pdfUrl: finalDownloadUrl,
            clientName: clientNameInput.trim(),
            signedAtLabel,
            signedAtMs,
            deliveryId: String(signingDelivery.id),
            invoice:
              typeof signingDelivery.invoice === "string"
                ? signingDelivery.invoice
                : "",
            clientLabel: cleanDeliveryClient(signingDelivery),
          };
          setDeliverySuccessBanner("Saved successfully");
          if (isDriver) {
            setPostClientSignView(postView);
            persistClientSignSession(postView);
          } else {
            resetSignModal();
          }
        } catch (e: unknown) {
          clearSignatureSuccessTimer();
          setDeliverySuccessBanner(null);
          console.error("SAVE ERROR:", e);
          log(
            "ERROR: " +
              (e &&
              typeof e === "object" &&
              "message" in e &&
              typeof (e as { message: unknown }).message === "string"
                ? String((e as { message: string }).message)
                : (() => {
                    try {
                      return JSON.stringify(e);
                    } catch {
                      return String(e);
                    }
                  })())
          );
          const anyE = e as { message?: string } | undefined;
          alert(
            "Save failed: " +
              (anyE && typeof anyE.message === "string"
                ? anyE.message
                : String(e ?? "Unknown error"))
          );
        }
      }, SAVE_TIMEOUT_MS);
      return;
    }

    if (signMode === "ops") {
      await runSignatureSaveWithGlobalTimeout(async () => {
        try {
          console.log("START SAVE");
          console.log("OPS: start saving");
          if (!signingDelivery?.id) throw new Error("Delivery ID missing");
          const canvasEl = canvasRef.current;
          if (!canvasEl) throw new Error("Canvas missing");

          const prepared = preparedBy.trim();
          if (!prepared) throw new Error("Select who prepared this delivery");

          log("STEP 1: export signature PNG");
          console.log("STEP: SIG_EXPORT START");
          const opsPngBytes = await withTimeout(
            exportSignaturePngUint8ForPdf(canvasEl),
            "SIG_EXPORT",
            15000
          );
          console.log("STEP: SIG_EXPORT DONE");

          if (opsPngBytes.byteLength < 400) {
            alert("Please sign in the signature area.");
            return;
          }

          const latest = (deliveries ?? []).find(
            (d) => d?.id === signingDelivery.id
          );
          const docRef = doc(db, "deliveries", signingDelivery.id);

          const sourcePdfUrl = deliveryStoredPdfUrl(latest);
          if (!sourcePdfUrl.trim()) {
            throw new Error("Missing original PDF URL");
          }

          log("STEP 2: EMBED (server)");
          const embedResult = await withTimeout(
            embedDeliverySignatureFn({
              deliveryId: docRef.id,
              fileUrl: sourcePdfUrl,
              signatureImage: pngUint8ToBase64(opsPngBytes),
              type: "ops",
              name: prepared,
            }),
            "EMBED_DELIVERY_SIGNATURE",
            120000
          );
          const opsSignedDownloadUrl = requireHttpsDownloadUrl(
            String(
              (embedResult.data as { fileUrl?: unknown })?.fileUrl ?? ""
            ),
            "OPS ops_signed.pdf fileUrl"
          );

          const isSupermarket = isSupermarketRegion(
            String(latest?.region ?? "")
          );

          log("STEP 3: FIRESTORE");
          console.log("STEP: FIRESTORE START");
          await withTimeout(
            updateDoc(docRef, {
              status: "ready",
              opsSigned: true,
              opsSignedBy: prepared,
              opsSignedAt: serverTimestamp(),
              fileUrl: opsSignedDownloadUrl,
              ...(isSupermarket
                ? {
                    plannedDeliveryDate: opsSignDeliveryDateStr.trim() || null,
                  }
                : {}),
            }),
            "FIRESTORE",
            10000
          );
          log("STEP 3: FIRESTORE DONE");
          console.log("STEP: FIRESTORE DONE");
          console.log("OPS: done");

          clearSignatureSuccessTimer();
          setOpsSignedInfo({
            name: prepared,
            time: Date.now(),
          });
          setDeliverySuccessBanner("Saved successfully");
          resetSignModal();
        } catch (err: unknown) {
          clearSignatureSuccessTimer();
          setDeliverySuccessBanner(null);
          if (
            err &&
            typeof err === "object" &&
            "message" in err &&
            (err as { message: string }).message === "Missing or invalid filePath"
          ) {
            return;
          }
          log(
            "ERROR: " +
              (err &&
              typeof err === "object" &&
              "message" in err &&
              typeof (err as { message: unknown }).message === "string"
                ? String((err as { message: string }).message)
                : (() => {
                    try {
                      return JSON.stringify(err);
                    } catch {
                      return String(err);
                    }
                  })())
          );
          const msg =
            err instanceof Error ? err.message : String(err ?? "Unknown error");
          console.error("SAVE ERROR:", err);
          if (msg === "Unable to load original PDF. Please retry.") {
            alert("Network issue — please retry");
          } else if (
            msg.includes("Failed to fetch") ||
            msg.includes("Upload failed - unstable connection")
          ) {
            alert("Upload failed. Please check connection and retry.");
          } else {
            alert("Save failed: " + msg);
          }
        }
      }, SAVE_TIMEOUT_MS);
      return;
    }
  };

  const bulkExtractLockRef = useRef(false);

  const handleBulkDownloadPdfsZip = useCallback(async () => {
    const dateKey = bulkExtractDate.trim();
    if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      alert("Choose a valid date (YYYY-MM-DD).");
      return;
    }
    if (bulkExtractLockRef.current) return;
    bulkExtractLockRef.current = true;
    setBulkExtractRunning(true);
    try {
      const qRef = query(
        collection(db, "deliveries"),
        where("status", "in", ["completed", "signed"])
      );
      const snap = await getDocs(qRef);
      const allCompleted = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Array<Record<string, unknown> & { id: string }>;

      const rowMatchesBulkDate = (row: Record<string, unknown>) => {
        const dd =
          typeof row.deliveryDate === "string"
            ? row.deliveryDate.trim()
            : "";
        let ms = deliverySignedAtMs(row);
        if (!ms) ms = firestoreToMillis(row.opsSignedAt);
        const signedKey = ms ? localDateKeyFromMs(ms) : "";
        return dd === dateKey || signedKey === dateKey;
      };

      const dateMatched = allCompleted.filter(rowMatchesBulkDate);
      const rows = dateMatched.filter((row) => row.extracted !== true);

      console.log(
        `[bulkDownloadPdfsZip] matched ${dateMatched.length} completed/signed docs for date ${dateKey}; ${rows.length} not yet extracted (will ZIP)`
      );

      if (rows.length === 0) {
        alert(
          "No matching completed deliveries for that date (or none left to extract)."
        );
        return;
      }

      const zip = new JSZip();
      const usedNames = new Set<string>();
      const includedIds: string[] = [];

      for (const row of rows) {
        const path = resolveDeliveryStoragePath(row);
        if (!path) continue;
        try {
          const zipEntryRef = ref(storage, path);
          const zipBuf = await withTimeout(
            getBytes(zipEntryRef),
            "BULK_ZIP_SOURCE_PDF",
            120000
          );
          const bytes =
            zipBuf instanceof Uint8Array ? zipBuf : new Uint8Array(zipBuf);
          let baseName =
            typeof row.fileName === "string" && row.fileName.trim()
              ? row.fileName.trim()
              : `${row.id}.pdf`;
          if (!baseName.toLowerCase().endsWith(".pdf")) {
            baseName += ".pdf";
          }
          let entryName = baseName;
          let n = 2;
          while (usedNames.has(entryName)) {
            const dot = baseName.lastIndexOf(".");
            entryName =
              dot > 0
                ? `${baseName.slice(0, dot)} (${n}).pdf`
                : `${baseName} (${n}).pdf`;
            n++;
          }
          usedNames.add(entryName);
          zip.file(entryName, bytes);
          includedIds.push(row.id);
        } catch (e) {
          console.error("ZIP skip", row.id, e);
        }
      }

      if (includedIds.length === 0) {
        alert(
          "Could not read any PDF files from storage for those deliveries."
        );
        return;
      }

      const blob = await zip.generateAsync({ type: "blob" });
      saveAs(blob, `deliveries-${dateKey}.zip`);

      const by = auth.currentUser?.email ?? "";
      const CHUNK = 400;
      for (let i = 0; i < includedIds.length; i += CHUNK) {
        const batch = writeBatch(db);
        const slice = includedIds.slice(i, i + CHUNK);
        for (const id of slice) {
          batch.update(doc(db, "deliveries", id), {
            extracted: true,
            extractedAt: serverTimestamp(),
            extractedBy: by,
          });
        }
        await batch.commit();
      }
    } catch (err) {
      console.error(err);
      alert("Bulk download failed. Check the console.");
    } finally {
      bulkExtractLockRef.current = false;
      setBulkExtractRunning(false);
    }
  }, [bulkExtractDate]);

  const filteredDeliveries = useMemo(() => {
    const rawDeliveries = deliveries ?? [];
    const live = rawDeliveries.filter((d) => {
      try {
        return (
          d != null &&
          typeof d === "object" &&
          d.id != null &&
          String(d.id).length > 0 &&
          !pendingDeleteIds.has(d.id)
        );
      } catch (e) {
        console.error("FILTER ERROR (live row)", e, d);
        return false;
      }
    });
    const visibleDeliveries = isDriver
      ? live.filter((d) =>
          deliveryDocRegionMatchesDriverSelection(d.region, region)
        )
      : live;
    const staffVisible =
      !isDriver && isMerchandising
        ? visibleDeliveries.filter((d) =>
            isSupermarketRegion(String(d.region ?? ""))
          )
        : visibleDeliveries;
    const scoped = isDriver
      ? visibleDeliveries.filter((d) => {
          if (
            d.status === "ready" ||
            d.status === "assigned" ||
            d.status === "in_progress" ||
            d.deliveryAttemptStatus === "not_available"
          ) {
            return true;
          }
          const completedLike =
            d.status === "completed" || String(d.status) === "signed";
          return completedLike;
        })
      : staffVisible;
    let afterCim = scoped;
    if (!isDriver && showCIMOnly) {
      afterCim = scoped.filter((d) => deliverySendToCIM(d));
    }
    const searched = afterCim.filter((d) => deliveryMatchesSearch(d, search));
    return [...searched].sort((a, b) => {
      const ka = deliveryAttemptSortKey(a);
      const kb = deliveryAttemptSortKey(b);
      if (ka !== kb) return ka - kb;
      const ta =
        a.createdAt?.toDate?.()?.getTime?.() ??
        (a.createdAt instanceof Date ? a.createdAt.getTime() : 0);
      const tb =
        b.createdAt?.toDate?.()?.getTime?.() ??
        (b.createdAt instanceof Date ? b.createdAt.getTime() : 0);
      return tb - ta;
    });
  }, [
    deliveries,
    region,
    isDriver,
    isMerchandising,
    pendingDeleteIds,
    search,
    showCIMOnly,
  ]);

  const listForUi = useMemo(() => {
    if (isDriver) return filteredDeliveries;
    if (isMerchandising) {
      return [...filteredDeliveries].sort((a, b) => {
        const ca = supermarketPlannedSortMs(a);
        const cb = supermarketPlannedSortMs(b);
        if (ca !== cb) return ca - cb;
        const ta =
          a.createdAt?.toDate?.()?.getTime?.() ??
          (a.createdAt instanceof Date ? a.createdAt.getTime() : 0);
        const tb =
          b.createdAt?.toDate?.()?.getTime?.() ??
          (b.createdAt instanceof Date ? b.createdAt.getTime() : 0);
        return ta - tb;
      });
    }
    let rows = filteredDeliveries ?? [];
    rows = (rows || []).filter((d) => {
      if (!d) return false;
      if (opsListTab === "pending") {
        return !d?.opsSignedAt;
      }
      if (opsListTab === "inProgress") {
        return !!(d?.opsSignedAt && !d?.clientSignedAt);
      }
      if (opsListTab === "completed") {
        return !!d?.clientSignedAt;
      }
      if (opsListTab === "myRegion") {
        if (!(region || "").trim()) return true;
        return (
          String(d.region || "").toLowerCase().trim() ===
          (region || "").toLowerCase().trim()
        );
      }
      return true;
    });
    return [...rows].sort((a, b) => {
      const ta =
        a.createdAt?.toDate?.()?.getTime?.() ??
        (a.createdAt instanceof Date ? a.createdAt.getTime() : 0);
      const tb =
        b.createdAt?.toDate?.()?.getTime?.() ??
        (b.createdAt instanceof Date ? b.createdAt.getTime() : 0);
      return tb - ta;
    });
  }, [filteredDeliveries, isDriver, isMerchandising, opsListTab, region]);

  const driverUsersForFilter = useMemo(() => listDriverUsers(users), [users]);

  const displayList = useMemo(() => {
    if (isDriver) return listForUi;
    let rows = listForUi;
    if (staffFilterDriver.trim()) {
      rows = rows.filter((d) =>
        deliveryMatchesStaffDriverFilter(
          d,
          staffFilterDriver,
          driverUsersForFilter
        )
      );
    }
    if (staffFilterDate.trim() || staffFilterDateEnd.trim()) {
      rows = rows.filter((d) => {
        const ms = deliverySignedAtMs(d);
        if (!ms) return false;
        const key = localDateKeyFromMs(ms);
        if (staffFilterDate.trim() && key < staffFilterDate.trim()) return false;
        if (staffFilterDateEnd.trim() && key > staffFilterDateEnd.trim()) {
          return false;
        }
        return true;
      });
    }
    if (staffFilterStatus.trim()) {
      const st = staffFilterStatus.trim().toLowerCase();
      rows = rows.filter((d) => {
        if (st === "not_available") {
          return d.deliveryAttemptStatus === "not_available";
        }
        return String(d.status || "").toLowerCase() === st;
      });
    }
    return rows;
  }, [
    isDriver,
    listForUi,
    staffFilterDriver,
    staffFilterDate,
    staffFilterDateEnd,
    staffFilterStatus,
    driverUsersForFilter,
  ]);

  const cappedDisplayList = useMemo(() => {
    if (isDriver || isMerchandising) return displayList;
    if (opsListTab === "completed") return displayList;
    return displayList.slice(0, deliveryListCap);
  }, [displayList, deliveryListCap, isDriver, isMerchandising, opsListTab]);

  const delayMinutesByDeliveryId = useMemo(() => {
    if (!showDeliveryAnalytics) return {} as Record<string, number | null>;
    const groups = new Map<string, any[]>();
    for (const d of deliveries ?? []) {
      if (d.status !== "completed" && String(d.status) !== "signed") continue;
      const ms = deliverySignedAtMs(d);
      if (!ms) continue;
      const gid = deliveryDriverGroupId(d);
      const day = localDateKeyFromMs(ms);
      const key = `${gid}\0${day}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(d);
    }
    const out: Record<string, number | null> = {};
    for (const [, arr] of groups) {
      arr.sort(
        (a, b) => deliverySignedAtMs(a)! - deliverySignedAtMs(b)!
      );
      for (let i = 0; i < arr.length; i++) {
        const id = arr[i].id as string;
        if (i === 0) out[id] = null;
        else {
          const prev = deliverySignedAtMs(arr[i - 1])!;
          const cur = deliverySignedAtMs(arr[i])!;
          out[id] = Math.max(0, Math.round((cur - prev) / 60000));
        }
      }
    }
    return out;
  }, [deliveries, showDeliveryAnalytics]);

  const workingHoursRows = useMemo(() => {
    if (!showDeliveryAnalytics) return [];
    type Row = {
      driverGroupId: string;
      driverDisplayName: string;
      dateKey: string;
      startMs: number;
      endMs: number;
    };
    const groups = new Map<string, Row>();
    for (const d of deliveries ?? []) {
      if (d.status !== "completed" && String(d.status) !== "signed") continue;
      const ms = deliverySignedAtMs(d);
      if (!ms) continue;
      const gid = deliveryDriverGroupId(d);
      const day = localDateKeyFromMs(ms);
      const key = `${gid}\0${day}`;
      const label = resolvedDeliveryDriverName(d);
      const prev = groups.get(key);
      if (!prev) {
        groups.set(key, {
          driverGroupId: gid,
          driverDisplayName: label,
          dateKey: day,
          startMs: ms,
          endMs: ms,
        });
      } else {
        prev.startMs = Math.min(prev.startMs, ms);
        prev.endMs = Math.max(prev.endMs, ms);
        if (prev.driverDisplayName === "Unknown" && label !== "Unknown") {
          prev.driverDisplayName = label;
        }
      }
    }
    return [...groups.values()].sort((a, b) => {
      if (a.dateKey !== b.dateKey) return b.dateKey.localeCompare(a.dateKey);
      return a.driverDisplayName.localeCompare(b.driverDisplayName);
    });
  }, [deliveries, showDeliveryAnalytics]);

  const workingHoursGrouped = useMemo(() => {
    type WhRow = (typeof workingHoursRows)[number];
    if (!showDeliveryAnalytics) {
      return { byDate: [] as { key: string; items: WhRow[] }[], byDriver: [] as { key: string; items: WhRow[] }[] };
    }
    const q = whSearch.trim().toLowerCase();
    let rows = workingHoursRows;
    if (q) {
      rows = rows.filter(
        (r) =>
          r.driverDisplayName.toLowerCase().includes(q) ||
          r.dateKey.toLowerCase().includes(q)
      );
    }
    const byDateMap = new Map<string, WhRow[]>();
    const byDriverMap = new Map<string, WhRow[]>();
    for (const row of rows) {
      if (!byDateMap.has(row.dateKey)) byDateMap.set(row.dateKey, []);
      byDateMap.get(row.dateKey)!.push(row);
      const dk = row.driverDisplayName || "Unknown";
      if (!byDriverMap.has(dk)) byDriverMap.set(dk, []);
      byDriverMap.get(dk)!.push(row);
    }
    const byDate = [...byDateMap.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, items]) => ({
        key,
        items: [...items].sort((a, b) =>
          a.driverDisplayName.localeCompare(b.driverDisplayName)
        ),
      }));
    const byDriver = [...byDriverMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, items]) => ({
        key,
        items: [...items].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
      }));
    return { byDate, byDriver };
  }, [workingHoursRows, showDeliveryAnalytics, whSearch]);

  const useGroupedCompletedUi = !isDriver && opsListTab === "completed";

  const completedGroups = useMemo(() => {
    if (!useGroupedCompletedUi) return null;
    const map = new Map<string, typeof displayList>();
    for (const d of displayList) {
      const key = formatInvoiceDateFolder(d);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(d);
    }
    const keys = [...map.keys()];
    const isoKeys = keys
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
      .sort((a, b) => b.localeCompare(a));
    if (keys.includes("unknown")) isoKeys.push("unknown");
    return isoKeys.map((key) => ({ key, items: map.get(key)! }));
  }, [displayList, useGroupedCompletedUi]);

  const [openCompletedDateKeys, setOpenCompletedDateKeys] = useState<
    Record<string, boolean>
  >({});
  const completedGroupsSigRef = useRef("");

  useEffect(() => {
    if (!completedGroups?.length) {
      if (completedGroupsSigRef.current !== "") {
        completedGroupsSigRef.current = "";
        setOpenCompletedDateKeys({});
      }
      return;
    }
    const sig = completedGroups.map((g) => g.key).join("|");
    if (sig === completedGroupsSigRef.current) return;
    completedGroupsSigRef.current = sig;
    const first = completedGroups[0].key;
    const init: Record<string, boolean> = {};
    for (const g of completedGroups) {
      init[g.key] = g.key === first;
    }
    setOpenCompletedDateKeys(init);
  }, [completedGroups]);

  const toggleCompletedDate = (key: string) => {
    setOpenCompletedDateKeys((prev) => {
      const currentlyOpen = Object.prototype.hasOwnProperty.call(prev, key)
        ? prev[key]
        : key === completedGroups?.[0]?.key;
      return { ...prev, [key]: !currentlyOpen };
    });
  };

  const isCompletedGroupOpen = (key: string) => {
    if (!completedGroups?.length) return false;
    if (Object.prototype.hasOwnProperty.call(openCompletedDateKeys, key)) {
      return openCompletedDateKeys[key];
    }
    return key === completedGroups[0].key;
  };

  const useMerchandisingGroupedUi = isMerchandising && !isDriver;

  const merchandisingGroups = useMemo(() => {
    if (!useMerchandisingGroupedUi) return null;
    const map = new Map<string, typeof displayList>();
    for (const d of displayList) {
      const key = supermarketPlannedDateKey(d) ?? "no_planned_date";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(d);
    }
    const keys = [...map.keys()];
    const iso = keys
      .filter((k) => k !== "no_planned_date")
      .sort((a, b) => a.localeCompare(b));
    if (keys.includes("no_planned_date")) iso.push("no_planned_date");
    return iso.map((key) => ({
      key,
      items: [...map.get(key)!].sort((a, b) => {
        const sa =
          a.status === "completed" || String(a.status) === "signed" ? 1 : 0;
        const sb =
          b.status === "completed" || String(b.status) === "signed" ? 1 : 0;
        if (sa !== sb) return sa - sb;
        const ta =
          a.createdAt?.toDate?.()?.getTime?.() ??
          (a.createdAt instanceof Date ? a.createdAt.getTime() : 0);
        const tb =
          b.createdAt?.toDate?.()?.getTime?.() ??
          (b.createdAt instanceof Date ? b.createdAt.getTime() : 0);
        return ta - tb;
      }),
    }));
  }, [displayList, useMerchandisingGroupedUi]);

  const merchandisingGroupHeaderLabel = (key: string) =>
    key === "no_planned_date"
      ? "Not scheduled yet"
      : formatCompletedGroupHeaderLabel(key);

  const [openMerchandisingDateKeys, setOpenMerchandisingDateKeys] = useState<
    Record<string, boolean>
  >({});
  const merchandisingGroupsSigRef = useRef("");

  useEffect(() => {
    if (!merchandisingGroups?.length) {
      if (merchandisingGroupsSigRef.current !== "") {
        merchandisingGroupsSigRef.current = "";
        setOpenMerchandisingDateKeys({});
      }
      return;
    }
    const sig = merchandisingGroups.map((g) => g.key).join("|");
    if (sig === merchandisingGroupsSigRef.current) return;
    merchandisingGroupsSigRef.current = sig;
    const first = merchandisingGroups[0].key;
    const init: Record<string, boolean> = {};
    for (const g of merchandisingGroups) {
      init[g.key] = g.key === first;
    }
    setOpenMerchandisingDateKeys(init);
  }, [merchandisingGroups]);

  const toggleMerchandisingDate = (key: string) => {
    setOpenMerchandisingDateKeys((prev) => {
      const currentlyOpen = Object.prototype.hasOwnProperty.call(prev, key)
        ? prev[key]
        : key === merchandisingGroups?.[0]?.key;
      return { ...prev, [key]: !currentlyOpen };
    });
  };

  const isMerchandisingGroupOpen = (key: string) => {
    if (!merchandisingGroups?.length) return false;
    if (Object.prototype.hasOwnProperty.call(openMerchandisingDateKeys, key)) {
      return openMerchandisingDateKeys[key];
    }
    return key === merchandisingGroups[0].key;
  };

  /* ================= UI ================= */

  const clearSignaturePad = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const persistClientSignSession = useCallback((view: PostClientSignView) => {
    if (!isDriver) return;
    try {
      localStorage.setItem(
        CLIENT_SIGN_LOCAL_STORAGE_KEY,
        JSON.stringify({
          pdfUrl: view.pdfUrl,
          signatureUrl: view.signatureImgUrl,
          timestamp: view.signedAtMs,
          clientName: view.clientName,
          signedAtLabel: view.signedAtLabel,
          deliveryId: view.deliveryId,
          invoice: view.invoice,
          clientLabel: view.clientLabel,
        })
      );
    } catch {
      /* ignore */
    }
  }, [isDriver]);

  const handlePostClientSignDownloadPdf = useCallback(async () => {
    const pdfUrl = postClientSignView?.pdfUrl?.trim();
    if (!pdfUrl) return;
    try {
      const a = document.createElement("a");
      a.href = pdfUrl;
      a.download = "signed-document.pdf";
      a.rel = "noopener noreferrer";
      a.target = "_blank";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {
      console.error("Download failed", e);
      window.open(pdfUrl, "_blank");
    }
  }, [postClientSignView]);

  useEffect(() => {
    if (!isDriver || clientSignLsRestoreRef.current) return;
    clientSignLsRestoreRef.current = true;
    try {
      const raw = localStorage.getItem(CLIENT_SIGN_LOCAL_STORAGE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw) as Record<string, unknown>;
      const ts = typeof p.timestamp === "number" ? p.timestamp : 0;
      if (!ts || Date.now() - ts > CLIENT_SIGN_LS_TTL_MS) {
        localStorage.removeItem(CLIENT_SIGN_LOCAL_STORAGE_KEY);
        return;
      }
      const pdfUrl = typeof p.pdfUrl === "string" ? p.pdfUrl.trim() : "";
      const deliveryId = typeof p.deliveryId === "string" ? p.deliveryId : "";
      if (!pdfUrl || !deliveryId) return;
      const rawSig =
        typeof p.signatureUrl === "string" ? p.signatureUrl.trim() : "";
      const view: PostClientSignView = {
        pdfUrl,
        signatureImgUrl: httpsDownloadUrlOrEmpty(
          rawSig,
          "localStorage restore signatureUrl"
        ),
        clientName: typeof p.clientName === "string" ? p.clientName : "",
        signedAtLabel:
          typeof p.signedAtLabel === "string" ? p.signedAtLabel : "",
        signedAtMs: ts,
        deliveryId,
        invoice: typeof p.invoice === "string" ? p.invoice : "",
        clientLabel: typeof p.clientLabel === "string" ? p.clientLabel : "",
      };
      setPostClientSignView(view);
      setSigningDelivery({
        id: deliveryId,
        invoice: view.invoice,
        client: view.clientLabel,
      });
      setSignMode("client");
    } catch {
      try {
        localStorage.removeItem(CLIENT_SIGN_LOCAL_STORAGE_KEY);
      } catch {
        /* ignore */
      }
    }
  }, [isDriver]);

  const openDeliveryPdfForCard = (d: unknown) => {
    const url = deliveryStoredPdfUrl(d);
    if (url) {
      window.open(url, "_blank");
    } else {
      alert("No PDF available");
    }
  };

  const renderDeliveryCard = (d: (typeof displayList)[number]) => {
    if (d == null || d.id == null) return null;

    const signingThisDelivery =
      Boolean(savingSignature && signingDelivery?.id === d.id);

    const cleanClient = cleanDeliveryClient(d);
    const pdfHref = deliveryStoredPdfUrl(d);
    const isCompletedDelivery =
      d.status === "completed" || String(d.status) === "signed";
    const hasStorageFile =
      Boolean(pdfHref) && d.storageDeleted !== true;
    const canOpenPdf = hasStorageFile;
    const staffCompletedPdfActions =
      !isDriver &&
      (opsListTab === "completed" || isMerchandising) &&
      isCompletedDelivery &&
      canOpenPdf;
    const driverCompletedViewPdf =
      isDriver && isCompletedDelivery && canOpenPdf;
    const delayMin = delayMinutesByDeliveryId[d.id as string];
    const resolvedDriverLabel = resolvedDeliveryDriverName(d);
    const supermarketMissingPlan =
      isSupermarketRegion(String(d.region ?? "")) &&
      supermarketPlannedDateKey(d) == null;
    return (
    <div
      key={d.id}
      className={`w-full rounded-lg border p-3 md:p-4 shadow-sm flex flex-col gap-4 md:flex-row md:items-start md:justify-between ${
        supermarketMissingPlan
          ? "border-amber-200 bg-orange-50/80 ring-1 ring-amber-200/90"
          : "border-gray-200 bg-white"
      }`}
    >
      <div className="min-w-0 w-full flex-1">
        <div className="font-semibold text-sm md:text-base text-gray-900 truncate">
          {typeof d.invoice === "string" ? d.invoice : ""}
        </div>
        <div className="text-xs md:text-sm text-gray-500 truncate flex flex-wrap items-center gap-2">
          <span>{typeof d.region === "string" ? d.region : ""}</span>
          {supermarketMissingPlan && (
            <span
              className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-amber-900 font-medium"
              title="No planned delivery date — set when signing (ops)."
              aria-label="Warning: planned delivery not scheduled"
            >
              <span aria-hidden>⚠️</span>
              <span className="hidden sm:inline">Not scheduled</span>
            </span>
          )}
        </div>
        <div className="text-lg md:text-xl font-bold text-gray-900 mt-1 truncate">
          {cleanClient}
        </div>
        {typeof d.clientSignName === "string" &&
          d.clientSignName.trim() !== "" && (
            <div className="text-xs text-gray-600 mt-0.5 truncate">
              Signed as: {d.clientSignName}
            </div>
          )}
        {(d.status === "completed" || String(d.status) === "signed") && (
          <div className="text-xs text-gray-600 mt-0.5 truncate">
            Client signed:{" "}
            {formatFirestoreDateTime(d.clientSignedAt, { empty: "-" })}
          </div>
        )}
        {resolvedDriverLabel !== "Unknown" && (
          <div className="text-xs text-gray-600 mt-0.5 truncate">
            Delivered by: {resolvedDriverLabel}
          </div>
        )}
        {isSupermarketRegion(String(d.region ?? "")) && (
          <div className="text-xs text-gray-600 mt-2">
            Planned delivery: {formatPlannedDeliveryDisplay(d.plannedDeliveryDate)}
          </div>
        )}
        {isMerchandising && isSupermarketRegion(String(d.region ?? "")) && (
          <div className="text-xs text-gray-600 mt-2 space-y-0.5">
            <div>
              {isCompletedDelivery ? (
                <>
                  Delivered:{" "}
                  {(() => {
                    const ms = deliverySignedAtMs(d);
                    return ms
                      ? new Date(ms).toLocaleString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—";
                  })()}
                </>
              ) : (
                <span className="text-amber-800">Pending delivery</span>
              )}
            </div>
          </div>
        )}
        {showDeliveryAnalytics && delayMin != null && (
          <div className="text-xs text-amber-800 mt-0.5 truncate">
            Delay: {delayMin} min
          </div>
        )}
      </div>
    
      <div className="flex flex-col gap-2 items-stretch sm:items-end shrink-0 w-full sm:w-auto">
        <div className="flex flex-col items-start sm:items-end gap-1 w-full">
          <div className="flex flex-wrap justify-start sm:justify-end gap-1 w-full">
            <span
              className={`inline-block text-xs font-medium px-2 py-0.5 rounded ${
                d.status === "completed"
                  ? "bg-emerald-100 text-emerald-800"
                  : d.status === "ready"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-100 text-slate-700"
              }`}
            >
              {d.status || "new"}
            </span>
            {d.archived === true && (
              <span className="inline-block text-xs font-medium px-2 py-0.5 rounded bg-violet-100 text-violet-800">
                Archived
              </span>
            )}
          </div>
          {d.deliveryAttemptStatus === "not_available" && (
            <div className="text-left sm:text-right space-y-0.5 w-full max-w-full sm:max-w-xs">
              <span className="inline-block text-xs font-medium text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                Pending delivery
              </span>
              <div className="text-xs text-gray-500">
                Previous attempt recorded
              </div>
              {Array.isArray(d.attempts) && d.attempts.length > 0 && (
                <div className="text-xs text-gray-500">
                  Last attempt:{" "}
                  {formatDeliveryAttemptTime(
                    d.attempts[d.attempts.length - 1]?.timestamp
                  )}
                </div>
              )}
            </div>
          )}
        </div>
    
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 w-full sm:justify-end">
        {!isDriver && deliverySendToCIM(d) && (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end">
            <span
              style={{
                background: "#e6f4ff",
                color: "#007bff",
                padding: "2px 6px",
                borderRadius: "4px",
                fontSize: "12px",
              }}
            >
              CIM
            </span>
            <span
              style={{
                fontSize: "12px",
                color:
                  d.cimStatus === "pending"
                    ? "orange"
                    : d.cimStatus === "sent"
                      ? "green"
                      : d.cimStatus === "failed"
                        ? "red"
                        : "gray",
              }}
            >
              {d.cimStatus || "none"}
            </span>
            {d.status !== "completed" && String(d.status) !== "signed" && (
              <span
                className="inline-block text-xs px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-500 select-none cursor-default"
                aria-disabled
              >
                CIM PDF
              </span>
            )}
            {staffCanMutateDeliveries &&
              (d.status === "completed" || String(d.status) === "signed") &&
              d.cimStatus === "pending" &&
              d.sentToCIM !== true && (
              <button
                type="button"
                disabled={signingThisDelivery}
                onClick={() => void handleSendToCIM(d)}
                style={{
                  background: "#007bff",
                  color: "white",
                  border: "none",
                  padding: "4px 8px",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                Send to CIM
              </button>
            )}
            {staffCanMutateDeliveries &&
              (d.status === "completed" || String(d.status) === "signed") &&
              d.cimStatus === "failed" && (
              <button
                type="button"
                disabled={signingThisDelivery}
                onClick={() => void handleRetryCIM(d)}
                style={{
                  background: "red",
                  color: "white",
                  border: "none",
                  padding: "4px 8px",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                Retry
              </button>
            )}
          </div>
        )}
        {driverCompletedViewPdf && (
          <button
            type="button"
            disabled={signingThisDelivery}
            onClick={() => openDeliveryPdfForCard(d)}
            className="w-full sm:w-auto px-3 py-1.5 text-sm md:text-base rounded-md border border-gray-300 bg-white text-gray-800 hover:bg-gray-50 text-center sm:text-left disabled:opacity-50 disabled:cursor-not-allowed"
          >
            View PDF
          </button>
        )}
        {staffCompletedPdfActions && (
          <>
            <button
              type="button"
              disabled={signingThisDelivery}
              onClick={() => openDeliveryPdfForCard(d)}
              className="w-full sm:w-auto px-3 py-1.5 text-sm md:text-base rounded-md border border-gray-300 bg-white text-gray-800 hover:bg-gray-50 text-center sm:text-left disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Open PDF (Full View)
            </button>
            <button
              type="button"
              disabled={signingThisDelivery || downloadingId === d.id}
              onClick={() => void handleDownloadDeliveryPdf(d)}
              className="w-full sm:w-auto px-3 py-1.5 text-sm md:text-base rounded-md bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50 text-center sm:text-left"
            >
              {downloadingId === d.id
                ? "Downloading…"
                : "Download PDF"}
            </button>
          </>
        )}
        {d.storageDeleted === true ? (
          <span
            className="w-full sm:w-auto text-center px-3 py-1.5 text-sm md:text-base rounded-md border border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed select-none"
            title="File was archived and removed from storage"
          >
            Open PDF
          </span>
        ) : (
          canOpenPdf &&
          pdfHref &&
          !staffCompletedPdfActions &&
          !driverCompletedViewPdf && (
            <button
              type="button"
              disabled={signingThisDelivery}
              onClick={() => openDeliveryPdfForCard(d)}
              className="w-full sm:w-auto px-3 py-1.5 text-sm md:text-base rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 text-center sm:text-left disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Open PDF
            </button>
          )
        )}
        {staffCanMutateDeliveries && d.status === "new" && (
          <button
            type="button"
            disabled={signingThisDelivery}
            onClick={() => {
              try {
                localStorage.removeItem(CLIENT_SIGN_LOCAL_STORAGE_KEY);
              } catch {
                /* ignore */
              }
              setPostClientSignView(null);
              setSigningDelivery(d);
              setSignMode("ops");
              setPreparedBy("");
              setSigningClientName("");
              setSignFieldErrors({});
              setOpsSignDeliveryDateStr(plannedDeliveryDateToYyyyMmDd(d));
            }}
            className="w-full sm:w-auto px-3 py-1.5 text-sm md:text-base rounded-md bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Sign (Ops)
          </button>
        )}
        {(isDriver || staffCanMutateDeliveries) && d.status === "ready" && (
          <>
            <button
              type="button"
              disabled={signingThisDelivery}
                      onClick={() => {
                        try {
                          localStorage.removeItem(CLIENT_SIGN_LOCAL_STORAGE_KEY);
                        } catch {
                          /* ignore */
                        }
                        setPostClientSignView(null);
                        setSigningDelivery(d);
                        setSignMode("client");
                        setPreparedBy("");
                        setSigningClientName("");
                        setSignFieldErrors({});
                      }}
              className="w-full sm:w-auto px-3 py-1.5 text-sm md:text-base rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Sign (Client)
            </button>
            <button
              type="button"
              disabled={signingThisDelivery || recordingNotAvailableId === d.id}
              onClick={() => void handleClientNotAvailable(d)}
              className="w-full sm:w-auto px-3 py-1.5 text-sm md:text-base rounded-md border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              {recordingNotAvailableId === d.id
                ? "Recording…"
                : "Client not available"}
            </button>
          </>
        )}
        {!isDriver && d.status === "completed" && (
          <span
            className="w-full sm:w-auto text-center px-3 py-1.5 text-sm md:text-base rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 cursor-default select-none"
            aria-disabled
          >
            Completed
          </span>
        )}
        {staffCanMutateDeliveries &&
          canDestroyDelivery &&
          d.status === "completed" &&
          d.archived !== true && (
            <button
              type="button"
              disabled={signingThisDelivery || archivingId === d.id}
              onClick={() => void handleArchiveDelivery(d)}
              className="w-full sm:w-auto px-3 py-1.5 text-sm md:text-base rounded-md border border-violet-300 bg-violet-50 text-violet-900 hover:bg-violet-100 disabled:opacity-60"
            >
              {archivingId === d.id ? "Archiving…" : "Archive PDF"}
            </button>
          )}
        {staffCanMutateDeliveries && canDestroyDelivery && (
          <button
            type="button"
            disabled={signingThisDelivery}
            onClick={() => void handleDeleteDelivery(d)}
            className="w-full sm:w-auto px-3 py-1.5 text-sm md:text-base rounded-md border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Delete PDF
          </button>
        )}
        </div>
      </div>
    </div>
    );

  };

  if (deliveries === null) {
    return (
      <div className="w-full py-3 md:py-6 text-sm md:text-base text-center text-gray-600">
        Loading...
      </div>
    );
  }

  return (
    <div className="w-full py-3 md:py-6 text-sm md:text-base">
      <h1 className="text-xl md:text-2xl font-semibold text-gray-900 mb-4 md:mb-6">
        {isMerchandising ? "Supermarket deliveries" : "Deliveries"}
      </h1>
      {deliverySuccessBanner && (
        <div
          className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 text-center"
          role="status"
        >
          {deliverySuccessBanner}
        </div>
      )}

      {isDriver && (
        <section className="mb-6 w-full rounded-lg border border-gray-200 bg-white p-3 md:p-4 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <label className="text-sm md:text-base font-medium text-gray-700 shrink-0">
              Your Route
            </label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full sm:max-w-xs border border-gray-300 rounded-md px-3 py-2 text-sm md:text-base bg-white"
            >
              {DELIVERY_REGION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setDriverQueryLimit((n) => n + 50)}
              className="w-full sm:w-auto rounded-md border border-gray-300 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-100 md:text-base"
            >
              Load more (up to {driverQueryLimit + 50} per query)
            </button>
          </div>
        </section>
      )}

      {staffCanMutateDeliveries && (
        <section className="mb-8 w-full rounded-lg border border-gray-200 bg-white p-3 md:p-4 shadow-sm">
          <h2 className="text-sm md:text-base font-medium text-gray-700 mb-3">
            Upload PDF
          </h2>
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <label className="text-sm md:text-base text-gray-600 shrink-0">
              Region
            </label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full sm:max-w-xs border border-gray-300 rounded-md px-3 py-2 text-sm md:text-base bg-white"
            >
              {DELIVERY_REGION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-white text-sm md:text-base font-medium cursor-pointer hover:bg-blue-700 w-full sm:w-fit">
              <span>Choose PDF</span>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleStaffNewDeliveryUpload(file);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <label className="mt-3 inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isCIM}
              onChange={(e) => setIsCIM(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-800">Send to CIM</span>
          </label>
          <p className="mt-2 text-xs text-gray-600">
            Use region <span className="font-medium">Supermarkets</span> for
            supermarket deliveries. Planned date is set at ops sign; real
            delivery date when the client signs.
          </p>
          <p className="mt-2 text-xs md:text-sm text-gray-500">
            Filename format:{" "}
            <code className="bg-gray-100 px-1 rounded">
              Invoice - Client.pdf
            </code>
          </p>
        </section>
      )}

      <section>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-3">
          <h2 className="text-base md:text-lg font-medium text-gray-900">
            List ({displayList.length})
          </h2>
          <input
            type="text"
            placeholder="Search invoice or client..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:max-w-md border border-gray-300 rounded-md px-3 py-2 text-sm md:text-base bg-white"
            aria-label="Search invoice or client"
          />
        </div>

        {!isDriver && !isMerchandising && (
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 mb-3 p-3 rounded-lg border border-gray-200 bg-white">
            <div className="flex flex-col gap-1 min-w-[140px]">
              <label className="text-xs font-medium text-gray-600">
                Driver
              </label>
              <select
                value={staffFilterDriver}
                onChange={(e) => setStaffFilterDriver(e.target.value)}
                className="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white"
              >
                <option value="">All drivers</option>
                {driverUsersForFilter.map((u: any) => (
                  <option key={u.id} value={u.id}>
                    {String(u.name || "").trim() || u.email || u.id}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1 min-w-[140px]">
              <label className="text-xs font-medium text-gray-600">
                Signed from
              </label>
              <input
                type="date"
                value={staffFilterDate}
                onChange={(e) => setStaffFilterDate(e.target.value)}
                className="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white"
              />
            </div>
            <div className="flex flex-col gap-1 min-w-[140px]">
              <label className="text-xs font-medium text-gray-600">
                Signed to
              </label>
              <input
                type="date"
                value={staffFilterDateEnd}
                onChange={(e) => setStaffFilterDateEnd(e.target.value)}
                className="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white"
              />
            </div>
            <div className="flex flex-col gap-1 min-w-[140px]">
              <label className="text-xs font-medium text-gray-600">
                Status
              </label>
              <select
                value={staffFilterStatus}
                onChange={(e) => setStaffFilterStatus(e.target.value)}
                className="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white"
              >
                <option value="">All statuses</option>
                <option value="new">New</option>
                <option value="ready">Ready</option>
                <option value="completed">Completed</option>
                <option value="not_available">Client not available</option>
              </select>
            </div>
          </div>
        )}

        {staffCanMutateDeliveries && !isMerchandising && (
          <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
            <p className="text-xs font-semibold text-emerald-900 mb-2">
              Bulk download completed PDFs (ZIP)
            </p>
            <div className="flex flex-col sm:flex-row flex-wrap gap-2 items-stretch sm:items-end">
              <label className="flex flex-col gap-1 text-sm text-gray-700 min-w-[160px]">
                Delivery date
                <input
                  type="date"
                  value={bulkExtractDate}
                  onChange={(e) => setBulkExtractDate(e.target.value)}
                  className="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white"
                />
              </label>
              <button
                type="button"
                disabled={bulkExtractRunning}
                onClick={() => void handleBulkDownloadPdfsZip()}
                className="h-fit rounded-md bg-emerald-700 text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
              >
                {bulkExtractRunning ? "Working…" : "Download All PDFs"}
              </button>
            </div>
            <p className="mt-2 text-xs text-emerald-900/80">
              Snapshot at click: <code className="bg-white/90 px-1 rounded">status</code>{" "}
              completed/signed; row included if <code className="bg-white/90 px-1 rounded">deliveryDate</code>{" "}
              or sign date (client or ops) matches the selected day (YYYY-MM-DD).{" "}
              <code className="bg-white/90 px-1 rounded">extracted</code> not true. Marked extracted only
              for files in the ZIP.
            </p>
          </div>
        )}

        {!isDriver && !isMerchandising && (
          <div
            className="flex flex-wrap items-center gap-2 mb-3"
            role="group"
            aria-label="CIM list scope"
          >
            <button
              type="button"
              onClick={() => setShowCIMOnly(false)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                !showCIMOnly
                  ? "bg-slate-700 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setShowCIMOnly(true)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                showCIMOnly
                  ? "bg-slate-700 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              CIM Only
            </button>
          </div>
        )}

        {!isDriver && !isMerchandising && (
          <div
            className="flex flex-wrap gap-2 mb-3"
            role="tablist"
            aria-label="Delivery list filters"
          >
            <button
              type="button"
              role="tab"
              aria-selected={opsListTab === "pending"}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                opsListTab === "pending"
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              onClick={() => setOpsListTab("pending")}
            >
              Pending signature
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={opsListTab === "inProgress"}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                opsListTab === "inProgress"
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              onClick={() => setOpsListTab("inProgress")}
            >
              In progress
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={opsListTab === "completed"}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                opsListTab === "completed"
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              onClick={() => setOpsListTab("completed")}
            >
              Completed
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={opsListTab === "myRegion"}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                opsListTab === "myRegion"
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              onClick={() => setOpsListTab("myRegion")}
            >
              My region ({region})
            </button>
          </div>
        )}

        {(() => {
          try {
            const list = cappedDisplayList ?? [];
            return (
              <div className="space-y-3">
                {displayList.length === 0 && (
                  <p className="text-sm md:text-base text-gray-500 py-8 text-center border border-dashed border-gray-200 rounded-lg">
                    {search.trim()
                      ? isMerchandising
                        ? "No supermarket deliveries match your search."
                        : "No deliveries match your search."
                      : isMerchandising
                        ? "No supermarket deliveries in this view."
                        : isDriver
                          ? "No deliveries for this region"
                          : opsListTab === "pending"
                            ? "Nothing waiting for ops signature."
                            : opsListTab === "inProgress"
                              ? "Nothing in progress in this view."
                              : opsListTab === "completed"
                                ? "No completed deliveries in this view."
                                : `No deliveries for region “${region}”.`}
                  </p>
                )}

                {useMerchandisingGroupedUi && merchandisingGroups
                  ? merchandisingGroups.map(({ key, items }) => (
                      <div
                        key={key}
                        className="rounded-lg border border-gray-200 bg-gray-50/80 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleMerchandisingDate(key)}
                          className="w-full flex items-center justify-between gap-3 px-3 py-2.5 md:px-4 md:py-3 text-left bg-white hover:bg-slate-50 border-b border-gray-200 text-sm md:text-base font-medium text-gray-900"
                          aria-expanded={isMerchandisingGroupOpen(key)}
                        >
                          <span>{merchandisingGroupHeaderLabel(key)}</span>
                          <span className="flex items-center gap-2 shrink-0 text-xs font-normal text-gray-500">
                            <span>{items.length}</span>
                            <span aria-hidden className="text-gray-400">
                              {isMerchandisingGroupOpen(key) ? "▼" : "▶"}
                            </span>
                          </span>
                        </button>
                        {isMerchandisingGroupOpen(key) && (
                          <div className="p-3 space-y-3 bg-slate-50/40">
                            {(items ?? []).map((d) => {
                              if (!d) return null;
                              try {
                                return renderDeliveryCard(d);
                              } catch (err) {
                                console.error("RENDER ERROR", err, d);
                                return null;
                              }
                            })}
                          </div>
                        )}
                      </div>
                    ))
                  : useGroupedCompletedUi && completedGroups
                    ? completedGroups.map(({ key, items }) => (
                        <div
                          key={key}
                          className="rounded-lg border border-gray-200 bg-gray-50/80 overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => toggleCompletedDate(key)}
                            className="w-full flex items-center justify-between gap-3 px-3 py-2.5 md:px-4 md:py-3 text-left bg-white hover:bg-slate-50 border-b border-gray-200 text-sm md:text-base font-medium text-gray-900"
                            aria-expanded={isCompletedGroupOpen(key)}
                          >
                            <span>{formatCompletedGroupHeaderLabel(key)}</span>
                            <span className="flex items-center gap-2 shrink-0 text-xs font-normal text-gray-500">
                              <span>{items.length}</span>
                              <span aria-hidden className="text-gray-400">
                                {isCompletedGroupOpen(key) ? "▼" : "▶"}
                              </span>
                            </span>
                          </button>
                          {isCompletedGroupOpen(key) && (
                            <div className="p-3 space-y-3 bg-slate-50/40">
                              {(items ?? []).map((d) => {
                                if (!d) return null;
                                try {
                                  return renderDeliveryCard(d);
                                } catch (err) {
                                  console.error("RENDER ERROR", err, d);
                                  return null;
                                }
                              })}
                            </div>
                          )}
                        </div>
                      ))
                    : list.map((d) => {
                        if (!d) return null;
                        try {
                          return renderDeliveryCard(d);
                        } catch (err) {
                          console.error("RENDER ERROR", err, d);
                          return null;
                        }
                      })}
              </div>
            );
          } catch (e) {
            console.error("RENDER ERROR", e);
            return (
              <p className="text-sm text-red-700 py-8 px-4 text-center border border-red-200 rounded-lg bg-red-50">
                Something went wrong
              </p>
            );
          }
        })()}

        {!isDriver &&
          !isMerchandising &&
          opsListTab !== "completed" &&
          displayList.length > cappedDisplayList.length && (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setDeliveryListCap((n) => n + 120)}
                className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50"
              >
                Show more ({displayList.length - cappedDisplayList.length} hidden)
              </button>
            </div>
          )}

        {showDeliveryAnalytics && workingHoursRows.length > 0 && (
          <div className="mt-8 rounded-lg border border-gray-200 bg-white p-4 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3">
              <h3 className="text-base font-semibold text-gray-900 sm:mr-2">
                Working hours
              </h3>
              <div className="flex flex-col gap-1 min-w-[140px]">
                <label className="text-xs font-medium text-gray-600">
                  Group by
                </label>
                <select
                  value={whGroupBy}
                  onChange={(e) =>
                    setWhGroupBy(e.target.value as "date" | "driver")
                  }
                  className="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white"
                >
                  <option value="date">Date → driver</option>
                  <option value="driver">Driver → date</option>
                </select>
              </div>
              <div className="flex flex-col gap-1 flex-1 min-w-[160px] max-w-md">
                <label className="text-xs font-medium text-gray-600">
                  Search
                </label>
                <input
                  type="search"
                  placeholder="Driver or date (YYYY-MM-DD)"
                  value={whSearch}
                  onChange={(e) => setWhSearch(e.target.value)}
                  className="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white"
                />
              </div>
            </div>
            {(whGroupBy === "date"
              ? workingHoursGrouped.byDate
              : workingHoursGrouped.byDriver
            ).map((group) => {
              const topKey = `wh-${whGroupBy}-${group.key}`;
              const topOpen = whOpenKeys[topKey] !== false;
              const fmt = (ms: number) =>
                new Date(ms).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                });
              const rowWorkedMin = (row: (typeof workingHoursRows)[number]) =>
                Math.max(0, Math.round((row.endMs - row.startMs) / 60000));
              let groupTotal = 0;
              for (const row of group.items) groupTotal += rowWorkedMin(row);
              const gh = Math.floor(groupTotal / 60);
              const gm = groupTotal % 60;

              type WhR = (typeof workingHoursRows)[number];
              const byDriverInDate = (): [string, WhR[]][] => {
                const m = new Map<string, WhR[]>();
                for (const row of group.items) {
                  const k = row.driverDisplayName || "Unknown";
                  if (!m.has(k)) m.set(k, []);
                  m.get(k)!.push(row);
                }
                return [...m.entries()].sort((a, b) =>
                  a[0].localeCompare(b[0])
                );
              };
              const byDateForDriver = (): [string, WhR[]][] => {
                const m = new Map<string, WhR[]>();
                for (const row of group.items) {
                  const k = row.dateKey;
                  if (!m.has(k)) m.set(k, []);
                  m.get(k)!.push(row);
                }
                return [...m.entries()].sort((a, b) =>
                  b[0].localeCompare(a[0])
                );
              };

              return (
                <div
                  key={topKey}
                  className="rounded-lg border border-gray-100 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setWhOpenKeys((p) => ({ ...p, [topKey]: topOpen ? false : true }))
                    }
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium bg-slate-50 hover:bg-slate-100 text-gray-900"
                  >
                    <span>
                      {whGroupBy === "date"
                        ? `Date ${group.key}`
                        : `Driver ${group.key}`}
                    </span>
                    <span className="text-xs font-normal text-gray-600 shrink-0">
                      {gh}h {gm}min total · {group.items.length} row
                      {group.items.length !== 1 ? "s" : ""}{" "}
                      {topOpen ? "▼" : "▶"}
                    </span>
                  </button>
                  {topOpen && (
                    <div className="p-3 space-y-4 bg-white">
                      {whGroupBy === "date"
                        ? byDriverInDate().map(([driverName, rows]) => {
                            let subT = 0;
                            for (const r of rows) subT += rowWorkedMin(r);
                            const sh = Math.floor(subT / 60);
                            const sm = subT % 60;
                            return (
                              <div key={`${topKey}-${driverName}`}>
                                <p className="text-xs font-semibold text-gray-700 mb-1">
                                  {driverName}{" "}
                                  <span className="font-normal text-gray-500">
                                    ({sh}h {sm}min)
                                  </span>
                                </p>
                                <div className="overflow-x-auto rounded border border-gray-100">
                                  <table className="min-w-full text-sm text-left">
                                    <thead className="bg-gray-50 text-xs text-gray-600">
                                      <tr>
                                        <th className="px-2 py-1.5">Start</th>
                                        <th className="px-2 py-1.5">End</th>
                                        <th className="px-2 py-1.5">Worked</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {rows.map((row) => {
                                        const wm = rowWorkedMin(row);
                                        const wH = Math.floor(wm / 60);
                                        const wM = wm % 60;
                                        return (
                                          <tr
                                            key={`${row.driverGroupId}-${row.dateKey}`}
                                          >
                                            <td className="px-2 py-1.5">
                                              {fmt(row.startMs)}
                                            </td>
                                            <td className="px-2 py-1.5">
                                              {fmt(row.endMs)}
                                            </td>
                                            <td className="px-2 py-1.5">
                                              {wH}h {wM}min
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            );
                          })
                        : byDateForDriver().map(([dateKey, rows]) => {
                            let subT = 0;
                            for (const r of rows) subT += rowWorkedMin(r);
                            const sh = Math.floor(subT / 60);
                            const sm = subT % 60;
                            return (
                              <div key={`${topKey}-${dateKey}`}>
                                <p className="text-xs font-semibold text-gray-700 mb-1">
                                  {dateKey}{" "}
                                  <span className="font-normal text-gray-500">
                                    ({sh}h {sm}min)
                                  </span>
                                </p>
                                <div className="overflow-x-auto rounded border border-gray-100">
                                  <table className="min-w-full text-sm text-left">
                                    <thead className="bg-gray-50 text-xs text-gray-600">
                                      <tr>
                                        <th className="px-2 py-1.5">Start</th>
                                        <th className="px-2 py-1.5">End</th>
                                        <th className="px-2 py-1.5">Worked</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {rows.map((row) => {
                                        const wm = rowWorkedMin(row);
                                        const wH = Math.floor(wm / 60);
                                        const wM = wm % 60;
                                        return (
                                          <tr
                                            key={`${row.driverGroupId}-${row.dateKey}`}
                                          >
                                            <td className="px-2 py-1.5">
                                              {fmt(row.startMs)}
                                            </td>
                                            <td className="px-2 py-1.5">
                                              {fmt(row.endMs)}
                                            </td>
                                            <td className="px-2 py-1.5">
                                              {wH}h {wM}min
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            );
                          })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {signingDelivery &&
        (signMode !== null || postClientSignView) && (
        <div className="fixed inset-0 z-50 flex items-stretch md:items-center justify-center p-0 md:p-4 bg-black/50 overflow-y-auto overscroll-contain">
          <div
            className="bg-white w-full h-full max-h-screen md:max-h-[min(46rem,100vh)] md:max-w-2xl md:rounded-xl shadow-xl min-h-0 my-auto md:my-0 md:h-auto"
            style={{
              maxHeight: "min(90vh, 100dvh)",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div className="p-4 border-b font-semibold text-gray-900 shrink-0">
              Sign Delivery
              <p className="text-sm font-normal text-gray-600 truncate mt-1 font-sans">
                {typeof signingDelivery.invoice === "string"
                  ? signingDelivery.invoice
                  : ""}{" "}
                — {cleanDeliveryClient(signingDelivery)}
              </p>
            </div>

            <div
              className="min-h-0 flex-1 space-y-4 pb-28"
              style={{
                overflowY: "auto",
                flex: 1,
                padding: "16px",
                WebkitOverflowScrolling: "touch",
              }}
            >
              {postClientSignView ? (
                <div className="space-y-3">
                  <p className="text-base font-medium text-emerald-800">
                    Saved successfully
                  </p>
                  <SignModalPdfViewer
                    key={postClientSignView.pdfUrl}
                    blobUrl={postClientSignView.pdfUrl}
                  />
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => void handlePostClientSignDownloadPdf()}
                      className="flex-1 px-4 py-2.5 rounded-lg border border-gray-800 bg-gray-900 text-white font-medium hover:bg-gray-800 text-center"
                    >
                      Download PDF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openPdfUrl(postClientSignView.pdfUrl)
                      }
                      className="flex-1 px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-900 font-medium hover:bg-gray-50 text-center"
                    >
                      Open PDF (new tab)
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {signModalHasPdfPreview ? (
                    <div style={{ position: "relative" }}>
                      {opsSignedInfo && (
                        <div
                          style={{
                            position: "absolute",
                            top: 16,
                            left: 16,
                            background: "rgba(255,255,255,0.95)",
                            padding: "10px 14px",
                            borderRadius: 8,
                            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
                            fontSize: 12,
                            zIndex: 9999,
                          }}
                        >
                          <div style={{ fontWeight: 600 }}>OPS Signed</div>
                          <div>{opsSignedInfo.name}</div>
                          <div style={{ opacity: 0.7 }}>
                            {new Date(opsSignedInfo.time).toLocaleString(
                              "en-GB",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              }
                            )}
                          </div>
                        </div>
                      )}
                      <SignModalPdfViewer
                        key={signModalPublicPdfUrl}
                        blobUrl={signModalPublicPdfUrl}
                      />
                    </div>
                  ) : (
                    <div className="flex min-h-[8rem] items-center justify-center rounded border border-dashed border-gray-200 bg-gray-50 text-sm text-gray-500 px-4 py-6">
                      {filePath
                        ? "No PDF URL for this delivery"
                        : "No file path for preview"}
                    </div>
                  )}

                  {signMode === "ops" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Upload / replace PDF
                        </label>
                        <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-gray-300 bg-white text-sm font-medium text-gray-800 cursor-pointer hover:bg-gray-50 w-full sm:w-fit">
                          <span>Choose PDF</span>
                          <input
                            type="file"
                            accept="application/pdf"
                            className="hidden"
                            disabled={savingSignature}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleUpload(f);
                              e.target.value = "";
                            }}
                          />
                        </label>
                        <p className="mt-1 text-xs text-gray-500">
                          Saves to Storage as{" "}
                          <code className="bg-gray-100 px-1 rounded">
                            deliveries/…/original.pdf
                          </code>{" "}
                          and updates <code className="bg-gray-100 px-1">fileUrl</code>.
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Prepared by
                        </label>
                        <select
                          value={preparedBy || ""}
                          onChange={(e) => setPreparedBy(e.target.value)}
                          disabled={savingSignature}
                          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm md:text-base disabled:opacity-50"
                        >
                          <option value="">Select…</option>
                          {users.map((u: any) => (
                            <option key={u.id} value={u.name}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      {isSupermarketRegion(
                        String(signingDelivery?.region ?? "")
                      ) && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Planned delivery date
                          </label>
                          <input
                            type="date"
                            value={opsSignDeliveryDateStr}
                            onChange={(e) =>
                              setOpsSignDeliveryDateStr(e.target.value)
                            }
                            disabled={savingSignature}
                            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm md:text-base disabled:opacity-50"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {signMode === "client" && (
                    <input
                      type="text"
                      value={signingClientName}
                      onChange={(e) => {
                        setSigningClientName(e.target.value);
                        setSignFieldErrors((p) => ({ ...p, clientName: false }));
                      }}
                      placeholder="Enter client name"
                      autoComplete="off"
                      aria-label="Enter client name"
                      disabled={savingSignature}
                      className={`w-full border p-2 rounded text-sm md:text-base disabled:opacity-50 ${
                        signFieldErrors.clientName
                          ? "border-red-500 ring-1 ring-red-300"
                          : "border-gray-300"
                      }`}
                    />
                  )}

                  <div
                    className={`border rounded h-40 bg-white overflow-hidden relative ${savingSignature ? "pointer-events-none opacity-60" : ""}`}
                  >
                    <canvas
                      ref={bindSignatureCanvas}
                      className="w-full h-full touch-none cursor-crosshair block bg-transparent"
                    />
                  </div>
                </>
              )}
            </div>

            <div
              className="z-20 shrink-0 flex flex-col sm:flex-row sm:flex-wrap sm:justify-end"
              style={{
                position: "sticky",
                bottom: 0,
                background: "white",
                padding: "12px",
                paddingBottom:
                  "max(12px, env(safe-area-inset-bottom, 0px))",
                borderTop: "1px solid #eee",
                display: "flex",
                gap: "10px",
                justifyContent: "flex-end",
                boxShadow: "0 -4px 12px rgba(0,0,0,0.06)",
              }}
            >
              {signatureSaveError && !postClientSignView ? (
                <div
                  className="w-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-sm text-red-900 sm:order-first sm:basis-full"
                  role="alert"
                >
                  {signatureSaveError}
                </div>
              ) : null}
              {postClientSignView ? (
                <button
                  type="button"
                  onClick={() => resetSignModal()}
                  className="w-full sm:w-auto px-3 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700"
                >
                  Done
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={clearSignaturePad}
                    disabled={
                      savingSignature ||
                      (signMode === "ops" && isOpsSigned)
                    }
                    className="w-full sm:w-auto px-3 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => resetSignModal()}
                    disabled={
                      savingSignature ||
                      (signMode === "ops" && isOpsSigned)
                    }
                    className="w-full sm:w-auto px-3 py-2 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveSignature}
                    disabled={signatureSaveButtonDisabled}
                    style={{
                      opacity: signatureSaveButtonDisabled ? 0.5 : 1,
                      cursor: signatureSaveButtonDisabled
                        ? "not-allowed"
                        : "pointer",
                    }}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {savingSignature ? (
                      <>
                        <InlineSpinner />
                        Saving...
                      </>
                    ) : (
                      "Save"
                    )}
                  </button>
                </>
              )}
            </div>

            <div
              style={{
                maxHeight: 150,
                overflow: "auto",
                background: "#000",
                color: "#00ff00",
                fontSize: 12,
                padding: 8,
                marginTop: 10,
              }}
            >
              {debugLogs.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}