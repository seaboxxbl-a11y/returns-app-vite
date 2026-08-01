/**
 * Upload area — file selection only (Sprint A2). No parsing.
 */

import { memo, useRef } from "react";

type UploadAreaProps = {
  disabled?: boolean;
  onFileSelected: (file: File) => void;
  label?: string;
};

function UploadArea({
  disabled,
  onFileSelected,
  label = "Upload",
}: UploadAreaProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFileSelected(file);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {label}
      </button>
    </>
  );
}

export default memo(UploadArea);
