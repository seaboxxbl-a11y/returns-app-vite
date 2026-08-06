import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import DeliveriesAnalyticsPanel from "../deliveries/components/DeliveriesAnalyticsPanel";
import DeliveriesPlaceholderPanel from "../deliveries/components/DeliveriesPlaceholderPanel";
import DeliveriesSidebar from "../deliveries/components/DeliveriesSidebar";
import DeliveriesToolbar from "../deliveries/components/DeliveriesToolbar";
import DeliveriesWorkspaceLayout from "../deliveries/components/DeliveriesWorkspaceLayout";
import DeliveryCard from "../deliveries/components/DeliveryCard";
import DeliveryDetailSlideOver from "../deliveries/components/DeliveryDetailSlideOver";
import type { SidebarViewId } from "../deliveries/types/deliveryV3";
import {
  formatDeliveryDateDisplay,
  formatTimestamp,
  toDeliveryCardModel,
} from "../deliveries/utils/deliveryDisplay";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { auth, db, functions, storage } from "../firebase/firebaseConfig";
import { buildStoragePathWithYyyyMmDd } from "../utils/clientDocumentPdfBuilders";
import { normalizeRole } from "../utils/userRole";
import {
  createDeliveryDocument,
  deleteDeliveryDocument,
  updateDeliveryDocument,
} from "../deliveries/services/deliveryWriteService";
import { flashDeepLinkElement } from "../hooks/useDeepLinkTarget";
import { notifyRecordGone } from "../notifications/utils/notificationNavigation";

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

function formatDate(ts: any) {
  return formatTimestamp(ts);
}

function sidebarToActiveFilter(view: SidebarViewId): string {
  switch (view) {
    case "today":
      return "today";
    case "pending":
      return "ops";
    case "in_progress":
      return "client";
    case "delivered":
      return "completed";
    default:
      return "all";
  }
}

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
  const [searchParams, setSearchParams] = useSearchParams();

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
  const [sidebarView, setSidebarView] = useState<SidebarViewId>("today");
  const [regionFilter, setRegionFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [driverFilter, setDriverFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedDelivery, setSelectedDelivery] = useState<DeliveryV3 | null>(null);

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
  const signModalScrollRef = useRef<HTMLDivElement | null>(null);
  const signPadWrapRef = useRef<HTMLDivElement | null>(null);
  const isDriver = role === "driver";
  const deepLinkHandled = useRef<string | null>(null);

  /** Open / expand delivery from notification deep link. */
  useEffect(() => {
    if (loading) return;
    const deliveryId = (searchParams.get("deliveryId") || "").trim();
    if (!deliveryId) return;
    if (deepLinkHandled.current === deliveryId) return;

    const match =
      list.find((d) => d.id === deliveryId) ||
      list.find((d) => d.invoice === deliveryId);

    if (!match) {
      deepLinkHandled.current = deliveryId;
      notifyRecordGone();
      return;
    }

    deepLinkHandled.current = deliveryId;
    setActiveFilter("all");
    setRegionFilter("all");
    setSearchTerm(match.invoice || match.id);
    setSelectedDelivery(match);

    // If sign modal already open for this delivery, refresh from latest list row
    if (signing && (signing.id === match.id || signing.invoice === match.invoice)) {
      setSigning(match);
    }

    const shouldScroll = searchParams.get("highlight") === "1";
    const timeout = window.setTimeout(() => {
      const el = document.querySelector(
        `[data-delivery-id="${CSS.escape(match.id)}"]`
      ) as HTMLElement | null;
      flashDeepLinkElement(el, { scroll: shouldScroll });
    }, 120);

    // Clear query so refresh doesn't re-fire; keep path
    const next = new URLSearchParams(searchParams);
    next.delete("deliveryId");
    next.delete("expand");
    next.delete("highlight");
    setSearchParams(next, { replace: true });

    return () => window.clearTimeout(timeout);
  }, [loading, list, searchParams, setSearchParams, signing]);

  const toggleItem = (id: string) => {
    setExpandedItems((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const resolveOriginalDownloadName = (url: string, fallbackName: string, d: DeliveryV3 & Record<string, unknown>): string => {
    const fromDoc =
      String(d.originalName ?? d.fileName ?? d.filename ?? "").trim();
    if (fromDoc) {
      return fromDoc.toLowerCase().endsWith(".pdf") ? fromDoc : `${fromDoc}.pdf`;
    }

    try {
      const withoutQuery = String(url || "").split("?")[0];
      const encodedTail = withoutQuery.split("/").pop() || "";
      const decodedTail = decodeURIComponent(encodedTail);
      const afterSlash = decodedTail.includes("/") ? decodedTail.split("/").pop() || "" : decodedTail;
      const sanitized = afterSlash.replace(/^\d{10,}_/, "").trim();
      if (sanitized) return sanitized;
    } catch {
      // fallback below
    }
    return fallbackName;
  };

  const downloadFile = async (url: string, fileName: string) => {
    const response = await fetch(url);
    const blob = await response.blob();

    const link = document.createElement("a");
    const blobUrl = window.URL.createObjectURL(blob);
    link.href = blobUrl;

    link.download = fileName || "document.pdf";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
  };

  const openInNewTab = (url: string) => {
    const newWindow = window.open("", "_blank");

    if (newWindow) {
      newWindow.opener = null;
      newWindow.location.href = url;
    } else {
      console.warn("⚠️ Popup blocked, opening in same tab");
      window.location.href = url;
    }
  };

  const handleOpenPdf = async (fileUrl: string) => {
    console.log("📄 Opening PDF:", fileUrl);

    if (!fileUrl) {
      console.error("❌ No fileUrl provided");
      return;
    }

    try {
      let finalUrl = fileUrl;

      // Resolve Firebase Storage path if needed
      if (!fileUrl.startsWith("http")) {
        const { getDownloadURL, ref } = await import("firebase/storage");
        const { storage } = await import("../firebase/firebaseConfig");

        const storageRef = ref(storage, fileUrl);
        finalUrl = await getDownloadURL(storageRef);
      }

      // ✅ FORCE OPEN (WORKS ON ALL DEVICES)
      window.location.href = finalUrl;
    } catch (error) {
      console.error("❌ Failed to open PDF:", error);
    }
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

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return;
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#111";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    };

    syncSize();
    requestAnimationFrame(syncSize);
    const t = window.setTimeout(syncSize, 100);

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
    canvas.addEventListener("touchstart", start as EventListener, {
      passive: false,
    });
    canvas.addEventListener("touchmove", draw as EventListener, {
      passive: false,
    });
    window.addEventListener("touchend", stop);
    window.addEventListener("resize", syncSize);

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => syncSize())
        : null;
    const padEl = signPadWrapRef.current;
    if (ro && padEl) ro.observe(padEl);

    return () => {
      window.clearTimeout(t);
      ro?.disconnect();
      canvas.removeEventListener("mousedown", start as EventListener);
      canvas.removeEventListener("mousemove", draw as EventListener);
      window.removeEventListener("mouseup", stop);
      canvas.removeEventListener("touchstart", start as EventListener);
      canvas.removeEventListener("touchmove", draw as EventListener);
      window.removeEventListener("touchend", stop);
      window.removeEventListener("resize", syncSize);
    };
  }, [signing]);

  /** Lock background scroll while sign modal is open (no scroll position changes). */
  useEffect(() => {
    if (!signing || !signType) return;
    setPreviewError(false);
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouchAction;
    };
  }, [signing, signType]);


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

  const handleSidebarChange = (view: SidebarViewId) => {
    setSidebarView(view);
    const mapped = sidebarToActiveFilter(view);
    if (mapped !== "all") setActiveFilter(mapped);
    else if (["failed", "scheduled", "pod"].includes(view)) setActiveFilter("all");
  };

  const workspaceFiltered = useMemo(() => {
    let rows = filteredDeliveries;

    if (dateFilter) {
      rows = rows.filter((d) => {
        const iso = logidisDateInputValue(d) || String(d.deliveryDate ?? "").slice(0, 10);
        return iso === dateFilter;
      });
    }

    if (driverFilter !== "all") {
      rows = rows.filter((d) => (d.opsSignedBy || "").trim() === driverFilter);
    }

    if (statusFilter !== "all") {
      rows = rows.filter(
        (d) => String(d.status ?? "").toLowerCase() === statusFilter.toLowerCase()
      );
    }

    if (sidebarView === "failed") {
      rows = rows.filter((d) => d.status === "new" && !d.opsSignedAt);
    } else if (sidebarView === "scheduled") {
      rows = rows.filter((d) => d.deliveryDate || d.plannedDate);
    } else if (sidebarView === "pod") {
      rows = rows.filter((d) => isV3ClientSigned(d));
    }

    return rows;
  }, [filteredDeliveries, dateFilter, driverFilter, statusFilter, sidebarView]);

  const driverOptions = useMemo(() => {
    const set = new Set<string>();
    for (const d of list) {
      const name = (d.opsSignedBy || "").trim();
      if (name) set.add(name);
    }
    return [...set].sort();
  }, [list]);

  const sidebarCounts = useMemo(() => {
    const src = isDriver ? list : visibleList;
    const todayStr = new Date().toDateString();
    return {
      today: src.filter((d) => {
        const date =
          (d.clientSignedAt as { toDate?: () => Date } | undefined)?.toDate?.() ||
          (d.opsSignedAt as { toDate?: () => Date } | undefined)?.toDate?.() ||
          (d as { uploadedAt?: { toDate?: () => Date } }).uploadedAt?.toDate?.();
        return date && new Date(date).toDateString() === todayStr;
      }).length,
      pending: src.filter((d) => !d.opsSignedAt && !isLogidisDelivery(d)).length,
      in_progress: src.filter((d) =>
        isLogidisDelivery(d) ? !isV3ClientSigned(d) : !!(d.opsSignedAt && !d.clientSignedAt)
      ).length,
      delivered: src.filter((d) => isV3ClientSigned(d)).length,
      failed: src.filter((d) => d.status === "new" && !d.opsSignedAt).length,
      scheduled: src.filter((d) => d.deliveryDate || d.plannedDate).length,
      pod: src.filter((d) => isV3ClientSigned(d)).length,
    } as Partial<Record<SidebarViewId, number>>;
  }, [list, visibleList, isDriver]);

  const exportDeliveriesCsv = () => {
    const header = "Invoice,Customer,Region,Status,Delivery Date,OPS Signed,Client Signed\n";
    const body = workspaceFiltered
      .map((d) =>
        [
          d.invoice,
          d.client,
          d.region,
          d.status,
          d.deliveryDate || "",
          formatDate(d.opsSignedAt),
          formatDate(d.clientSignedAt),
        ]
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "deliveries_export.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderDeliveryActions = (d: DeliveryV3) => {
    const signedRow = isV3ClientSigned(d);
    return (
      <div className="dlv-actions-row">
        <button
          type="button"
          className="dlv-action-btn dlv-action-btn--muted"
          onClick={() => {
            const fileUrl = resolveV3FileUrl(d);
            handleOpenPdf(fileUrl);
          }}
        >
          Open PDF
        </button>
        <button
          type="button"
          className="dlv-action-btn dlv-action-btn--primary"
          onClick={() => {
            const fileUrl = resolveV3FileUrl(d);
            const fileName = `${d.invoice} - ${((d as { clientName?: string }).clientName || d.client)}.pdf`;
            const originalName = resolveOriginalDownloadName(
              fileUrl,
              fileName,
              d as DeliveryV3 & Record<string, unknown>
            );
            void downloadFile(fileUrl, originalName || fileName || "Invoice.pdf");
          }}
        >
          Download PDF
        </button>
        {!isDriver && d.status === "new" && !isLogidisDelivery(d) && (
          <button
            type="button"
            className="dlv-action-btn dlv-action-btn--primary"
            onClick={() => {
              if (isV3ClientSigned(d)) {
                alert("Cannot modify a signed delivery");
                return;
              }
              setSelectedDelivery(null);
              setSigning(d);
              setSignType("ops");
            }}
          >
            Sign OPS
          </button>
        )}
        {!isLogidisDelivery(d) && (d.status === "ready" || signedRow) && (
          <button
            type="button"
            disabled={signedRow}
            className="dlv-action-btn dlv-action-btn--success"
            onClick={() => {
              if (signedRow) {
                alert("Already signed");
                return;
              }
              setSelectedDelivery(null);
              openClientSignModal(d);
            }}
          >
            {signedRow ? "Signed" : "Sign Client"}
          </button>
        )}
        {isDriver && !isLogidisDelivery(d) && (d.status === "ready" || signedRow) && (
          <button
            type="button"
            disabled={signedRow}
            className="dlv-action-btn dlv-action-btn--success"
            onClick={() => {
              if (signedRow) {
                alert("Already signed");
                return;
              }
              setSelectedDelivery(null);
              openClientSignModal(d);
            }}
          >
            {signedRow ? "Signed" : "Sign Client"}
          </button>
        )}
        {!isDriver && !isV3ClientSigned(d) && (
          <button
            type="button"
            className="dlv-action-btn dlv-action-btn--danger"
            onClick={() => void handleDelete(d)}
          >
            Delete
          </button>
        )}
      </div>
    );
  };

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
      await updateDeliveryDocument(
        "deliveries_v3",
        d.id,
        { deliveryDate: isoDate },
        {
          user: signerNameForAudit || null,
          previous: { ...d } as unknown as Record<string, unknown>,
          kind: "generic",
        }
      );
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
      await updateDeliveryDocument(
        "deliveries_v3",
        d.id,
        {
          logidisPhotoUrl: url,
          fileUrl: url,
          clientSigned: true,
          status: "signed",
          clientSignedAt: serverTimestamp(),
          clientSignedBy: signerNameForAudit || "unknown",
          completedAt: serverTimestamp(),
          visibleUntil: Date.now() + 12 * 60 * 60 * 1000,
        },
        {
          user: signerNameForAudit || null,
          previous: { ...d } as unknown as Record<string, unknown>,
          kind: "customer_signature",
        }
      );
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

      const docRef = await createDeliveryDocument(
        "deliveries_v3",
        {
          invoice,
          client,
          region: uploadRegion,
          fileUrl: downloadURL,
          status: "new",
          createdAt: serverTimestamp(),
          sendToCIM,
          deliveryType: uploadDeliveryType,
        },
        signerNameForAudit || null
      );

      await updateDeliveryDocument(
        "deliveries_v3",
        docRef.id,
        { fileUrl: downloadURL },
        {
          user: signerNameForAudit || null,
          previous: {
            invoice,
            client,
            region: uploadRegion,
            status: "new",
            fileUrl: downloadURL,
          },
          kind: "generic",
        }
      );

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
      await deleteDeliveryDocument(
        "deliveries_v3",
        item.id,
        { ...item } as unknown as Record<string, unknown>,
        signerNameForAudit || null
      );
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

        await updateDeliveryDocument(
          "deliveries_v3",
          signing.id,
          {
            fileUrl: nextFileUrl,
            status: "ready",
            opsSigned: true,
            opsSignedAt: serverTimestamp(),
            opsSignedBy: signerNameForAudit || "unknown",
            deliveryDate: opsDeliveryDate.trim(),
          },
          {
            user: signerNameForAudit || null,
            previous: { ...signing } as unknown as Record<string, unknown>,
            kind: "ops_signature",
          }
        );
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

        await updateDeliveryDocument(
          "deliveries_v3",
          signing.id,
          {
            status: "signed",
            clientSigned: true,
            clientSignedAt: serverTimestamp(),
            clientSignedBy: signerNameForAudit || "unknown",
            fileUrl: nextFileUrl,
            completedAt: serverTimestamp(),
            visibleUntil: Date.now() + 12 * 60 * 60 * 1000,
          },
          {
            user: signerNameForAudit || null,
            previous: { ...signing } as unknown as Record<string, unknown>,
            kind: "customer_signature",
          }
        );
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
              onClick={() => {
                const originalName = "";
                const fileName = "Invoice.pdf";
                void downloadFile(url, originalName || fileName || "Invoice.pdf");
              }}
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
            key={finalUrl}
            src={finalUrl}
            width="100%"
            height="100%"
            style={{ border: "none" }}
            title="Document preview"
            // Do not sandbox: Chrome's built-in PDF viewer renders blank inside sandboxed iframes.
            onError={() => setPreviewError(true)}
          />
        )}
      </div>
    );
  };

  const selectedModel = selectedDelivery
    ? toDeliveryCardModel(selectedDelivery)
    : null;


  return (
    <>
      <DeliveriesWorkspaceLayout
        title="Deliveries Workspace"
        subtitle="Upload, sign, and track supermarket & route deliveries"
      >
        <DeliveriesSidebar
          active={sidebarView}
          onChange={handleSidebarChange}
          counts={sidebarCounts}
        />

        <div className="dlv-main">
          {role !== "driver" && (
            <div className="dlv-upload-zone">
              <h2>Upload PDF</h2>
              <div className="flex flex-col md:flex-row gap-3 md:items-center flex-wrap">
                <select
                  value={uploadDeliveryType}
                  onChange={(e) =>
                    setUploadDeliveryType(e.target.value as "normal" | "logidis")
                  }
                  className="dlv-select"
                >
                  <option value="normal">Normal Delivery</option>
                  <option value="logidis">Logidis Delivery</option>
                </select>
                <select
                  value={uploadRegion}
                  onChange={(e) =>
                    setUploadRegion(e.target.value as (typeof REGION_OPTIONS)[number])
                  }
                  className="dlv-select"
                >
                  {REGION_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    checked={sendToCIM}
                    onChange={(e) => setSendToCIM(e.target.checked)}
                  />
                  Send to CIM
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                  className="dlv-input"
                  style={{ maxWidth: 220 }}
                />
                <button
                  type="button"
                  className="dlv-btn"
                  onClick={() => void handleUpload()}
                  disabled={!uploadFile || uploading}
                >
                  {uploading ? "Uploading…" : "Upload PDF"}
                </button>
              </div>
            </div>
          )}

          <DeliveriesToolbar
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            dateFilter={dateFilter}
            onDateFilterChange={setDateFilter}
            driverFilter={driverFilter}
            onDriverFilterChange={setDriverFilter}
            regionFilter={regionFilter}
            onRegionFilterChange={setRegionFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            driverOptions={driverOptions}
            regionOptions={REGION_OPTIONS}
            onExport={exportDeliveriesCsv}
            onRefresh={() => window.location.reload()}
            exportDisabled={!workspaceFiltered.length}
            hideRegion={isDriver}
          />

          {loading ? (
            <div className="dlv-cards-grid">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="dlv-shimmer h-48" aria-hidden />
              ))}
            </div>
          ) : sidebarView === "drivers" ? (
            <DeliveriesPlaceholderPanel
              title="Drivers"
              description="Driver roster and assignments — coming soon. Use region and driver filters in the toolbar meanwhile."
            />
          ) : sidebarView === "routes" ? (
            <DeliveriesPlaceholderPanel
              title="Routes"
              description="Route planning and optimisation — coming soon. Select a region to view deliveries by route."
            />
          ) : sidebarView === "analytics" ? (
            <DeliveriesAnalyticsPanel deliveries={list} />
          ) : isDriver && regionFilter === "all" ? (
            <p className="dlv-empty">Please select a route (region) to view deliveries.</p>
          ) : workspaceFiltered.length === 0 ? (
            <p className="dlv-empty">No deliveries match the current filters.</p>
          ) : (
            <div className="dlv-cards-grid">
              {workspaceFiltered.map((d) => (
                <DeliveryCard
                  key={d.id}
                  model={toDeliveryCardModel(d)}
                  onClick={() => setSelectedDelivery(d)}
                />
              ))}
            </div>
          )}
        </div>
      </DeliveriesWorkspaceLayout>

      {selectedModel && selectedDelivery && (
        <DeliveryDetailSlideOver
          model={selectedModel}
          onClose={() => setSelectedDelivery(null)}
          footer={renderDeliveryActions(selectedDelivery)}
        >
          <section className="dlv-slideover-section">
            <h3 className="dlv-slideover-section-title">Products</h3>
            <p className="text-sm text-slate-400">
              Line items are on the invoice PDF — open or download from actions below.
            </p>
          </section>

          <section className="dlv-slideover-section">
            <h3 className="dlv-slideover-section-title">Preparation checklist</h3>
            <ul className="text-sm text-slate-300 space-y-1 list-disc pl-4">
              <li>{selectedDelivery.opsSignedAt ? "✓ OPS preparation signed" : "○ Awaiting OPS sign-off"}</li>
              <li>{selectedDelivery.deliveryDate ? "✓ Delivery date scheduled" : "○ Delivery date not set"}</li>
              <li>{isV3ClientSigned(selectedDelivery) ? "✓ Proof of delivery captured" : "○ Awaiting customer proof"}</li>
            </ul>
          </section>

          <section className="dlv-slideover-section">
            <h3 className="dlv-slideover-section-title">Timeline</h3>
            <dl>
              <div className="dlv-dl-row">
                <dt>Uploaded</dt>
                <dd>{formatDate(selectedDelivery.createdAt)}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>OPS signed</dt>
                <dd>{formatDate(selectedDelivery.opsSignedAt)}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Client signed</dt>
                <dd>{formatDate(selectedDelivery.clientSignedAt)}</dd>
              </div>
              <div className="dlv-dl-row">
                <dt>Completed</dt>
                <dd>{formatDate(selectedDelivery.completedAt)}</dd>
              </div>
            </dl>
          </section>

          {isLogidisDelivery(selectedDelivery) && (
            <section className="dlv-slideover-section">
              <h3 className="dlv-slideover-section-title">Photos</h3>
              <label className="block text-sm text-slate-400 mb-1">Delivery date</label>
              <input
                type="date"
                className="dlv-input mb-2"
                value={logidisDateInputValue(selectedDelivery)}
                onChange={(e) =>
                  void handleLogidisDeliveryDateChange(selectedDelivery, e.target.value)
                }
                disabled={isV3ClientSigned(selectedDelivery)}
              />
              <p className="text-sm text-slate-400 mb-2">
                Proof: {selectedDelivery.logidisPhotoUrl ? "Uploaded" : "Awaiting photo"}
              </p>
              {selectedDelivery.logidisPhotoUrl && (
                <img
                  src={selectedDelivery.logidisPhotoUrl}
                  alt="Delivery proof"
                  className="max-h-40 rounded border border-slate-700 object-contain"
                />
              )}
              {!isV3ClientSigned(selectedDelivery) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  <label className="dlv-btn dlv-btn-ghost cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={logidisUploadingId === selectedDelivery.id}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleLogidisUpload(selectedDelivery, f);
                        e.target.value = "";
                      }}
                    />
                    Upload photo
                  </label>
                </div>
              )}
            </section>
          )}

          <section className="dlv-slideover-section">
            <h3 className="dlv-slideover-section-title">Payment collected</h3>
            <p className="text-sm text-slate-400">
              {(selectedDelivery as Record<string, unknown>).collectionAmount != null
                ? String((selectedDelivery as Record<string, unknown>).collectionAmount)
                : "No collection recorded on this delivery."}
            </p>
          </section>

          <section className="dlv-slideover-section">
            <h3 className="dlv-slideover-section-title">History</h3>
            <p className="text-sm text-slate-400">
              Region {selectedDelivery.region} · Status {selectedDelivery.status} ·{" "}
              {selectedDelivery.sendToCIM ? "CIM export enabled" : "Standard delivery"}
            </p>
          </section>
        </DeliveryDetailSlideOver>
      )}

      {signing &&
        signType &&
        createPortal(
          <div
            className="sbx-sign-modal-root"
            role="dialog"
            aria-modal="true"
            aria-label={
              signType === "ops" ? "OPS Signature" : "Client Signature"
            }
          >
            <div className="sbx-sign-modal sbx-card shadow-sbx-lg">
              <header className="sbx-sign-modal-header">
                <h3 className="text-lg font-semibold text-slate-900">
                  {signType === "ops" ? "OPS Signature" : "Client Signature"}
                </h3>
                <p className="text-sm text-gray-600">
                  {signing.invoice} - {signing.client}
                </p>
              </header>

              <div ref={signModalScrollRef} className="sbx-sign-modal-body">
                <div className="sbx-sign-fields">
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
                        <label className="block text-sm text-gray-600 mb-1">
                          Delivery date
                        </label>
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
                </div>

                <div className="sbx-sign-preview">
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
                        <div className="sbx-sign-pdf-frame">
                          {pdfUrl ? (
                            <iframe
                              src={safePdfUrl}
                              width="100%"
                              height="100%"
                              style={{ border: "none" }}
                              title="Delivery document"
                            />
                          ) : (
                            <div
                              style={{
                                textAlign: "center",
                                padding: "20px",
                                color: "#999",
                              }}
                            >
                              No document available
                            </div>
                          )}
                        </div>
                      );
                    })()}
                </div>

                <div
                  ref={signPadWrapRef}
                  tabIndex={-1}
                  className="sbx-sign-pad-section signature-area outline-none"
                  aria-label="Signature area"
                >
                  <p className="sbx-sign-pad-label">Signature</p>
                  {signType === "client" && isLogidisRegion(signing) ? (
                    <div className="space-y-1">
                      <label className="block text-sm text-gray-600">
                        Signed photo (Logidis)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          setLogidisPhoto(e.target.files?.[0] ?? null)
                        }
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
                    <div className="sbx-sign-pad border border-gray-300 rounded bg-white">
                      <canvas
                        ref={canvasRef}
                        className="sbx-sign-canvas touch-none"
                      />
                    </div>
                  )}
                </div>
              </div>

              <footer className="sbx-sign-modal-footer">
                {!(signType === "client" && isLogidisRegion(signing)) && (
                  <button
                    type="button"
                    className="px-3 py-2.5 bg-gray-500 text-white rounded min-h-12"
                    onClick={() => signatureRef.current?.clear?.()}
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetSignModal}
                  disabled={savingSign}
                  className="sbx-btn sbx-btn--secondary min-h-12"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveSignature()}
                  disabled={savingSign}
                  className="sbx-btn sbx-btn--primary min-h-12"
                >
                  {savingSign ? "Saving..." : "Save Signature"}
                </button>
              </footer>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
