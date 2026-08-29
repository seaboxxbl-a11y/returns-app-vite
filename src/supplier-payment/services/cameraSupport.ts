/**
 * Camera capability helpers — permission is requested only when capture starts.
 */

export type CameraSupportLevel = "live" | "capture-input" | "upload-only";

export function getCameraSupportLevel(): CameraSupportLevel {
  if (typeof navigator === "undefined") return "upload-only";

  if (
    typeof navigator.mediaDevices !== "undefined" &&
    typeof navigator.mediaDevices.getUserMedia === "function"
  ) {
    return "live";
  }

  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  if ("capture" in input) return "capture-input";

  return "upload-only";
}

export function isLiveCameraSupported(): boolean {
  return getCameraSupportLevel() === "live";
}

export async function requestRearCameraStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera API not available.");
  }

  const attempts: MediaStreamConstraints[] = [
    {
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
      audio: false,
    },
    { video: true, audio: false },
  ];

  let lastError: unknown;
  for (const constraints of attempts) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Camera unavailable.");
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  for (const track of stream.getTracks()) track.stop();
}

export async function captureVideoFrame(
  video: HTMLVideoElement,
  quality = 0.92
): Promise<Blob> {
  if (!video.videoWidth || !video.videoHeight) {
    throw new Error("Camera not ready.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported.");
  ctx.drawImage(video, 0, 0);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Capture failed."))),
      "image/jpeg",
      quality
    );
  });
}

export function mapCameraError(error: unknown): "denied" | "unavailable" | "unknown" {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      return "denied";
    }
    if (
      error.name === "NotFoundError" ||
      error.name === "NotReadableError" ||
      error.name === "OverconstrainedError"
    ) {
      return "unavailable";
    }
  }
  return "unknown";
}
