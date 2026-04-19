import { useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { getBytes, getDownloadURL, ref } from "firebase/storage";
import JSZip from "jszip";
import { db, storage } from "../firebase/firebaseConfig";
import {
  deliverySendToCIM,
  resolveDeliveryStoragePath,
} from "../utils/deliveryFirestore";

function openPdfUrl(url: string): void {
  const trimmed = url.trim();
  if (!trimmed) return;
  const newWin = window.open(trimmed, "_blank", "noopener,noreferrer");
  if (newWin == null) {
    window.location.href = trimmed;
  }
}

type Props = { user: User };

export default function CimDeliveriesPortal({ user }: Props) {
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [extractionFilter, setExtractionFilter] = useState<
    "all" | "pending" | "extracted"
  >("pending");
  const [openPdfHrefById, setOpenPdfHrefById] = useState<
    Record<string, string>
  >({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "deliveries"), (snap) => {
      const data: any[] = [];
      snap.forEach((d) => data.push({ id: d.id, ...d.data() }));
      setDeliveries(data);
    });
    return () => unsub();
  }, []);

  const baseList = useMemo(
    () =>
      deliveries.filter(
        (d) => d.status === "completed" && deliverySendToCIM(d)
      ),
    [deliveries]
  );

  const filtered = useMemo(() => {
    if (extractionFilter === "pending") {
      return baseList.filter((d) => d.cimExtracted !== true);
    }
    if (extractionFilter === "extracted") {
      return baseList.filter((d) => d.cimExtracted === true);
    }
    return baseList;
  }, [baseList, extractionFilter]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      await Promise.all(
        filtered.map(async (d) => {
          const id = d.id as string;
          const path = resolveDeliveryStoragePath(d);
          if (path) {
            try {
              next[id] = await getDownloadURL(ref(storage, path));
              return;
            } catch {
              /* use fileUrl */
            }
          }
          if (typeof d.fileUrl === "string" && d.fileUrl.trim()) {
            next[id] = d.fileUrl.trim();
          }
        })
      );
      if (!cancelled) setOpenPdfHrefById(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [filtered]);

  const handleDownloadPdf = async (d: any) => {
    const path = resolveDeliveryStoragePath(d);
    const downloadName =
      (typeof d.fileName === "string" && d.fileName.trim()) ||
      `${d.invoice || "delivery"}.pdf`;
    if (!path) {
      const u = typeof d.fileUrl === "string" ? d.fileUrl.trim() : "";
      if (u) {
        try {
          const res = await fetch(u);
          const blob = await res.blob();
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
          openPdfUrl(u);
        }
        return;
      }
      alert("No file available.");
      return;
    }
    setDownloadingId(d.id);
    try {
      const raw = await getBytes(ref(storage, path));
      const blob = new Blob([new Uint8Array(raw)], {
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

  const markExtracted = async (id: string) => {
    await updateDoc(doc(db, "deliveries", id), {
      cimExtracted: true,
      cimExtractedAt: serverTimestamp(),
      cimExtractedBy: user.uid,
    });
  };

  const downloadAllZip = async () => {
    if (filtered.length === 0) return;
    setDownloadingZip(true);
    try {
      const zip = new JSZip();
      for (const d of filtered) {
        const baseName =
          (typeof d.fileName === "string" && d.fileName.trim()) ||
          `delivery-${d.id}.pdf`;
        const safeName = baseName.replace(/[/\\]/g, "_");
        const entryName = `${String(d.id).slice(0, 12)}_${safeName}`;
        const path = resolveDeliveryStoragePath(d);
        let blob: Blob | null = null;
        if (path) {
          try {
            const raw = await getBytes(ref(storage, path));
            blob = new Blob([new Uint8Array(raw)], {
              type: "application/pdf",
            });
          } catch {
            blob = null;
          }
        }
        if (!blob && typeof d.fileUrl === "string" && d.fileUrl.trim()) {
          try {
            const res = await fetch(d.fileUrl.trim());
            blob = await res.blob();
          } catch {
            blob = null;
          }
        }
        if (blob) zip.file(entryName, blob);
      }
      const out = await zip.generateAsync({ type: "blob" });
      const dateStr = new Date().toISOString().slice(0, 10);
      const a = document.createElement("a");
      const blobUrl = URL.createObjectURL(out);
      a.href = blobUrl;
      a.download = `CIM_Documents_${dateStr}.zip`;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (e) {
      console.error(e);
      alert("Could not build ZIP.");
    } finally {
      setDownloadingZip(false);
    }
  };

  const cleanClient = (d: any) =>
    String(d.clientName || d.client || "").trim() || "—";

  return (
    <div className="w-full py-3 md:py-6 text-sm md:text-base space-y-4">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 justify-between">
        <h2 className="text-lg font-semibold text-gray-900">
          CIM documents ({filtered.length})
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setExtractionFilter("pending")}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              extractionFilter === "pending"
                ? "bg-slate-800 text-white"
                : "bg-gray-100 text-gray-800 hover:bg-gray-200"
            }`}
          >
            Pending extraction
          </button>
          <button
            type="button"
            onClick={() => setExtractionFilter("extracted")}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              extractionFilter === "extracted"
                ? "bg-slate-800 text-white"
                : "bg-gray-100 text-gray-800 hover:bg-gray-200"
            }`}
          >
            Extracted
          </button>
          <button
            type="button"
            onClick={() => setExtractionFilter("all")}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              extractionFilter === "all"
                ? "bg-slate-800 text-white"
                : "bg-gray-100 text-gray-800 hover:bg-gray-200"
            }`}
          >
            All
          </button>
          <button
            type="button"
            disabled={downloadingZip || filtered.length === 0}
            onClick={() => void downloadAllZip()}
            className="rounded-md px-3 py-1.5 text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {downloadingZip ? "Building ZIP…" : "Download All (ZIP)"}
          </button>
        </div>
      </div>

      <p className="text-xs text-gray-500">
        Completed deliveries marked for CIM. PDFs are not duplicated in
        storage.
      </p>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <p className="text-gray-500 text-center py-10 border border-dashed border-gray-200 rounded-lg">
            No documents in this view.
          </p>
        ) : (
          filtered.map((d) => {
            const pdfHref =
              openPdfHrefById[d.id as string] ??
              (typeof d.fileUrl === "string" ? d.fileUrl.trim() : "");
            const extracted = d.cimExtracted === true;
            return (
              <div
                key={d.id}
                className="rounded-lg border border-gray-200 bg-white p-3 md:p-4 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-gray-900 truncate">
                    {typeof d.invoice === "string" ? d.invoice : d.id}
                  </div>
                  <div className="text-gray-700 truncate">{cleanClient(d)}</div>
                  {extracted && (
                    <div className="text-xs text-emerald-700 mt-1">
                      Extracted
                    </div>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row flex-wrap gap-2 shrink-0">
                  {pdfHref ? (
                    <button
                      type="button"
                      onClick={() => openPdfUrl(pdfHref)}
                      className="px-3 py-1.5 text-sm rounded-md border border-gray-300 bg-white hover:bg-gray-50"
                    >
                      View PDF
                    </button>
                  ) : (
                    <span className="text-xs text-gray-400 px-2 py-1">
                      No PDF link
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={downloadingId === d.id}
                    onClick={() => void handleDownloadPdf(d)}
                    className="px-3 py-1.5 text-sm rounded-md bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50"
                  >
                    {downloadingId === d.id ? "Downloading…" : "Download PDF"}
                  </button>
                  {!extracted && (
                    <button
                      type="button"
                      onClick={() => void markExtracted(d.id as string)}
                      className="px-3 py-1.5 text-sm rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      Mark as Extracted
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
