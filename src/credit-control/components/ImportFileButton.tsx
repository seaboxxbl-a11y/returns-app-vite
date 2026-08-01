import { useRef } from "react";

type ImportFileButtonProps = {
  label: string;
  accept?: string;
  disabled?: boolean;
  onFileSelected?: (file: File) => void;
};

/**
 * Opens a native file selector. No upload or parsing.
 */
export default function ImportFileButton({
  label,
  accept,
  disabled,
  onFileSelected,
}: ImportFileButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={accept}
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && onFileSelected) {
            onFileSelected(file);
          }
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {label}
      </button>
    </>
  );
}
