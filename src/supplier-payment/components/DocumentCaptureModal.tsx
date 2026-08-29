import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";
import {
  captureVideoFrame,
  getCameraSupportLevel,
  isLiveCameraSupported,
  mapCameraError,
  requestRearCameraStream,
  stopMediaStream,
} from "../services/cameraSupport";
import {
  blobToObjectUrl,
  fileToNormalizedJpegBlob,
  revokeObjectUrl,
} from "../services/imageOrientation";
import {
  buildPdfFromImageBlobs,
  buildPdfPreviewUrl,
  defaultScanPdfFileName,
  releasePdfPreviewUrl,
} from "../services/scanPdfBuilder";

export type DocumentCaptureContext = "invoice" | "credit_note" | "gift";

export type CapturedPage = {
  id: string;
  previewUrl: string;
  blob: Blob;
};

type ScanStep = "capture" | "review" | "pdf-ready";

type Props = {
  open: boolean;
  context: DocumentCaptureContext;
  onClose: () => void;
  onComplete: (file: File) => void;
};

function newPageId(): string {
  return `page-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function DocumentCaptureModal({
  open,
  context,
  onClose,
  onComplete,
}: Props) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const captureInputRef = useRef<HTMLInputElement>(null);
  const imageInputId = useId();
  const captureInputId = useId();

  const [step, setStep] = useState<ScanStep>("capture");
  const [pages, setPages] = useState<CapturedPage[]>([]);
  const [retakeIndex, setRetakeIndex] = useState<number | null>(null);
  const [cameraError, setCameraError] = useState<"denied" | "unavailable" | "unknown" | null>(
    null
  );
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);

  const supportLevel = getCameraSupportLevel();
  const liveCamera = isLiveCameraSupported();

  const cleanupPages = useCallback((rows: CapturedPage[]) => {
    for (const row of rows) revokeObjectUrl(row.previewUrl);
  }, []);

  useEffect(() => {
    if (!open) {
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      return;
    }

    setStep("capture");
    setRetakeIndex(null);
    setCameraError(null);
    setError(null);
    setBusy(false);
    setPdfFile(null);
    setPdfPreviewUrl((prev) => {
      releasePdfPreviewUrl(prev);
      return null;
    });
    setPages((prev) => {
      cleanupPages(prev);
      return [];
    });
  }, [open, cleanupPages]);

  useEffect(() => {
    if (!open || step !== "capture" || !liveCamera) return;

    let cancelled = false;

    const startCamera = async () => {
      try {
        const stream = await requestRearCameraStream();
        if (cancelled) {
          stopMediaStream(stream);
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
          setCameraReady(true);
          setCameraError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setCameraError(mapCameraError(err));
          setCameraReady(false);
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopMediaStream(streamRef.current);
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setCameraReady(false);
    };
  }, [open, step, liveCamera]);

  useEffect(() => {
    return () => {
      stopMediaStream(streamRef.current);
      cleanupPages(pages);
      releasePdfPreviewUrl(pdfPreviewUrl);
    };
  }, [cleanupPages, pages, pdfPreviewUrl]);

  if (!open) return null;

  const addPageBlob = async (blob: Blob) => {
    const normalized = await fileToNormalizedJpegBlob(
      blob instanceof File ? blob : new File([blob], "page.jpg", { type: blob.type || "image/jpeg" })
    );
    const previewUrl = blobToObjectUrl(normalized);
    const page: CapturedPage = { id: newPageId(), previewUrl, blob: normalized };

    setPages((prev) => {
      if (retakeIndex != null && retakeIndex >= 0 && retakeIndex < prev.length) {
        revokeObjectUrl(prev[retakeIndex].previewUrl);
        const next = [...prev];
        next[retakeIndex] = page;
        return next;
      }
      return [...prev, page];
    });

    setRetakeIndex(null);
    setStep("review");
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraReady(false);
  };

  const handleCapturePhoto = async () => {
    setError(null);
    if (!videoRef.current || !cameraReady) return;
    setBusy(true);
    try {
      const frame = await captureVideoFrame(videoRef.current);
      await addPageBlob(frame);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("supplierPayment.documents.scan.captureFailed"));
    } finally {
      setBusy(false);
    }
  };

  const handleImageFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
      if (list.length === 0) return;

      if (retakeIndex != null && list.length === 1) {
        await addPageBlob(list[0]);
        return;
      }

      const newPages: CapturedPage[] = [];
      for (const file of list) {
        const normalized = await fileToNormalizedJpegBlob(file);
        newPages.push({
          id: newPageId(),
          previewUrl: blobToObjectUrl(normalized),
          blob: normalized,
        });
      }

      setPages((prev) => {
        if (retakeIndex != null && retakeIndex >= 0 && retakeIndex < prev.length && newPages[0]) {
          revokeObjectUrl(prev[retakeIndex].previewUrl);
          const next = [...prev];
          next[retakeIndex] = newPages[0];
          for (let i = 1; i < newPages.length; i++) next.push(newPages[i]);
          return next;
        }
        return [...prev, ...newPages];
      });
      setRetakeIndex(null);
      setStep("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("supplierPayment.documents.scan.uploadFailed"));
    } finally {
      setBusy(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
      if (captureInputRef.current) captureInputRef.current.value = "";
    }
  };

  const handleDeletePage = (index: number) => {
    setPages((prev) => {
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      revokeObjectUrl(removed.previewUrl);
      return next;
    });
  };

  const movePage = (index: number, direction: -1 | 1) => {
    setPages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleCreatePdf = async () => {
    if (pages.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const file = await buildPdfFromImageBlobs(
        pages.map((p) => p.blob),
        defaultScanPdfFileName(context)
      );
      const preview = await buildPdfPreviewUrl(file);
      releasePdfPreviewUrl(pdfPreviewUrl);
      setPdfFile(file);
      setPdfPreviewUrl(preview);
      setStep("pdf-ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("supplierPayment.documents.scan.pdfFailed"));
    } finally {
      setBusy(false);
    }
  };

  const handleUseDocument = () => {
    if (!pdfFile) return;
    onComplete(pdfFile);
    onClose();
  };

  const handleCancel = () => {
    onClose();
  };

  const startRetake = (index: number) => {
    setRetakeIndex(index);
    setStep("capture");
    setError(null);
  };

  const startAddPage = () => {
    setRetakeIndex(null);
    setStep("capture");
    setError(null);
  };

  return (
    <div
      className="sp-modal-backdrop sp-doc-scan-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sp-doc-scan-title"
    >
      <div className="sp-modal sp-modal--scan" onClick={(e) => e.stopPropagation()}>
        <div className="sp-modal-header">
          <h2 id="sp-doc-scan-title" className="sp-modal-title">
            {t("supplierPayment.documents.scan.title")}
          </h2>
          <button
            type="button"
            className="sp-modal-close"
            onClick={handleCancel}
            disabled={busy}
            aria-label={t("common.cancel")}
          >
            ×
          </button>
        </div>

        <div className="sp-modal-body sp-doc-scan-body">
          {step === "capture" ? (
            <>
              {liveCamera && !cameraError ? (
                <div className="sp-doc-camera-wrap">
                  <video
                    ref={videoRef}
                    className="sp-doc-camera-video"
                    playsInline
                    muted
                    autoPlay
                  />
                  {!cameraReady ? (
                    <p className="sp-doc-camera-status">
                      {t("supplierPayment.documents.scan.cameraStarting")}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="sp-doc-camera-fallback">
                  <p>{t("supplierPayment.documents.scan.cameraUnavailable")}</p>
                  {cameraError === "denied" ? (
                    <p className="sp-doc-camera-hint">
                      {t("supplierPayment.documents.scan.permissionDenied")}
                    </p>
                  ) : null}
                </div>
              )}

              <div className="sp-doc-scan-actions">
                {liveCamera && !cameraError ? (
                  <button
                    type="button"
                    className="sbx-btn sbx-btn--primary sp-doc-btn-large"
                    disabled={busy || !cameraReady}
                    onClick={() => void handleCapturePhoto()}
                  >
                    {retakeIndex != null
                      ? t("supplierPayment.documents.scan.retakePage")
                      : t("supplierPayment.documents.scan.takePhoto")}
                  </button>
                ) : null}

                {supportLevel === "capture-input" ? (
                  <>
                    <label htmlFor={captureInputId} className="sbx-btn sbx-btn--primary sp-doc-btn-large sp-file-label">
                      {t("supplierPayment.documents.scan.takePhoto")}
                      <input
                        id={captureInputId}
                        ref={captureInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sp-file-input-hidden"
                        disabled={busy}
                        onChange={(e) => void handleImageFiles(e.target.files)}
                      />
                    </label>
                  </>
                ) : null}

                <label htmlFor={imageInputId} className="sbx-btn sbx-btn--secondary sp-doc-btn-large sp-file-label">
                  {t("supplierPayment.documents.scan.uploadImages")}
                  <input
                    id={imageInputId}
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    multiple={retakeIndex == null}
                    className="sp-file-input-hidden"
                    disabled={busy}
                    onChange={(e) => void handleImageFiles(e.target.files)}
                  />
                </label>

                {pages.length > 0 ? (
                  <button
                    type="button"
                    className="sbx-btn sbx-btn--secondary sp-doc-btn-large"
                    disabled={busy}
                    onClick={() => setStep("review")}
                  >
                    {t("supplierPayment.documents.scan.backToReview")}
                  </button>
                ) : null}
              </div>
            </>
          ) : null}

          {step === "review" ? (
            <>
              <p className="sp-doc-pages-count">
                {t("supplierPayment.documents.scan.pagesCount").replace(
                  "{count}",
                  String(pages.length)
                )}
              </p>
              <div className="sp-doc-page-grid">
                {pages.map((page, index) => (
                  <div key={page.id} className="sp-doc-page-card">
                    <img src={page.previewUrl} alt="" className="sp-doc-page-thumb" />
                    <p className="sp-doc-page-label">
                      {t("supplierPayment.documents.scan.pageLabel").replace(
                        "{n}",
                        String(index + 1)
                      )}
                    </p>
                    <div className="sp-doc-page-actions">
                      <button
                        type="button"
                        className="sbx-btn sbx-btn--secondary sp-doc-btn-compact"
                        disabled={busy || index === 0}
                        onClick={() => movePage(index, -1)}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="sbx-btn sbx-btn--secondary sp-doc-btn-compact"
                        disabled={busy || index === pages.length - 1}
                        onClick={() => movePage(index, 1)}
                      >
                        →
                      </button>
                      <button
                        type="button"
                        className="sbx-btn sbx-btn--secondary sp-doc-btn-compact"
                        disabled={busy}
                        onClick={() => startRetake(index)}
                      >
                        {t("supplierPayment.documents.scan.retake")}
                      </button>
                      <button
                        type="button"
                        className="sbx-btn sbx-btn--secondary sp-doc-btn-compact sp-btn-danger"
                        disabled={busy}
                        onClick={() => handleDeletePage(index)}
                      >
                        {t("supplierPayment.documents.scan.delete")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="sp-doc-scan-actions">
                <button
                  type="button"
                  className="sbx-btn sbx-btn--secondary sp-doc-btn-large"
                  disabled={busy}
                  onClick={startAddPage}
                >
                  {t("supplierPayment.documents.scan.addPage")}
                </button>
                <button
                  type="button"
                  className="sbx-btn sbx-btn--primary sp-doc-btn-large"
                  disabled={busy || pages.length === 0}
                  onClick={() => void handleCreatePdf()}
                >
                  {busy
                    ? t("supplierPayment.documents.scan.creatingPdf")
                    : t("supplierPayment.documents.scan.createPdf")}
                </button>
              </div>
            </>
          ) : null}

          {step === "pdf-ready" && pdfFile && pdfPreviewUrl ? (
            <>
              <p className="sp-doc-pdf-ready">{t("supplierPayment.documents.scan.pdfReady")}</p>
              <div className="sp-doc-scan-actions">
                <a
                  href={pdfPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sbx-btn sbx-btn--secondary sp-doc-btn-large"
                >
                  {t("supplierPayment.documents.scan.previewPdf")}
                </a>
                <button
                  type="button"
                  className="sbx-btn sbx-btn--primary sp-doc-btn-large"
                  disabled={busy}
                  onClick={handleUseDocument}
                >
                  {t("supplierPayment.documents.scan.useDocument")}
                </button>
              </div>
            </>
          ) : null}

          {error ? (
            <p className="sp-form-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div className="sp-modal-footer">
          <button
            type="button"
            className="sbx-btn sbx-btn--secondary"
            disabled={busy}
            onClick={handleCancel}
          >
            {t("supplierPayment.documents.scan.cancelScan")}
          </button>
        </div>
      </div>
    </div>
  );
}
