import { useEffect } from "react";

type Props = {
  src: string | null;
  alt?: string;
  onClose: () => void;
};

export default function ImagePreviewModal({
  src,
  alt = "Preview",
  onClose,
}: Props) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen image"
      onClick={onClose}
    >
      <button
        type="button"
        className="absolute top-3 right-3 z-[101] rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/25"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      >
        Close
      </button>
      <img
        src={src}
        alt={alt}
        className="max-h-[90vh] object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onError={(e) => {
          console.error("[ImagePreview:modal] failed to load image", src);
          (e.target as HTMLImageElement).src = "";
        }}
      />
    </div>
  );
}
