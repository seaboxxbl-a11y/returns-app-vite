import { useId, useRef, useState } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";
import DocumentCaptureModal, {
  type DocumentCaptureContext,
} from "./DocumentCaptureModal";

type Props = {
  context: DocumentCaptureContext;
  value: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
  optional?: boolean;
};

export default function DocumentCapturePanel({
  context,
  value,
  onChange,
  disabled = false,
  optional = false,
}: Props) {
  const { t } = useTranslation();
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const pdfInputId = useId();
  const [scanOpen, setScanOpen] = useState(false);

  const handlePdfSelect = (file: File | null) => {
    if (!file) return;
    if (file.type !== "application/pdf") return;
    onChange(file);
  };

  const labelKey =
    context === "invoice"
      ? "supplierPayment.transactions.invoice.fields.pdf"
      : context === "credit_note"
        ? "supplierPayment.documents.creditNoteDocument"
        : "supplierPayment.documents.giftDocument";

  return (
    <div className="sp-doc-capture-panel">
      <span className="sp-field-label">
        {t(labelKey)}
        {!optional ? "" : ` (${t("supplierPayment.documents.optional")})`}
      </span>

      {value ? (
        <div className="sp-doc-capture-current">
          <p className="sp-file-name">{value.name}</p>
          <div className="sp-doc-capture-actions">
            <button
              type="button"
              className="sbx-btn sbx-btn--secondary sp-doc-btn-compact"
              disabled={disabled}
              onClick={() => onChange(null)}
            >
              {t("supplierPayment.documents.removeDocument")}
            </button>
          </div>
        </div>
      ) : (
        <p className="sp-doc-capture-empty">
          {t("supplierPayment.documents.noDocumentSelected")}
        </p>
      )}

      <div className="sp-doc-capture-actions sp-doc-capture-actions--primary">
        <label
          htmlFor={pdfInputId}
          className={`sbx-btn sbx-btn--secondary sp-doc-btn-large sp-file-label${
            disabled ? " sp-btn-disabled" : ""
          }`}
        >
          {t("supplierPayment.documents.uploadPdf")}
          <input
            id={pdfInputId}
            ref={pdfInputRef}
            type="file"
            accept="application/pdf"
            className="sp-file-input-hidden"
            disabled={disabled}
            onChange={(e) => {
              handlePdfSelect(e.target.files?.[0] ?? null);
              if (pdfInputRef.current) pdfInputRef.current.value = "";
            }}
          />
        </label>

        <button
          type="button"
          className="sbx-btn sbx-btn--primary sp-doc-btn-large"
          disabled={disabled}
          onClick={() => setScanOpen(true)}
        >
          {t("supplierPayment.documents.takePhotoScan")}
        </button>
      </div>

      <DocumentCaptureModal
        open={scanOpen}
        context={context}
        onClose={() => setScanOpen(false)}
        onComplete={(file) => {
          onChange(file);
          setScanOpen(false);
        }}
      />
    </div>
  );
}
