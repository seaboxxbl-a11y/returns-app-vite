import React from "react";

type Props = {
  /** Blob object URL from getBytes (Sign modal). */
  blobUrl: string;
  className?: string;
};

export default function SignModalPdfViewer({
  blobUrl,
  className = "",
}: Props) {
  const fileUrl = blobUrl;
  const previewUrl = fileUrl
    ? fileUrl.includes("?")
      ? fileUrl +
        "&response-content-type=application/pdf&response-content-disposition=inline"
      : fileUrl +
        "?response-content-type=application/pdf&response-content-disposition=inline"
    : "";
  const [previewError, setPreviewError] = React.useState(false);

  return (
    <div className={className}>
      <div
        style={{
          width: "100%",
          height: "400px",
          background: "#111",
          borderRadius: "8px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {!previewError ? (
          <iframe
            src={previewUrl}
            width="100%"
            height="100%"
            style={{ border: "none" }}
            onError={() => setPreviewError(true)}
          />
        ) : null}

        <div
          style={{
            position: "absolute",
            textAlign: "center",
            color: "white",
          }}
        >
          <div style={{ marginBottom: "10px", opacity: 0.7 }}>
            PDF Preview
          </div>
          <button
            type="button"
            onClick={() => window.open(fileUrl, "_blank")}
            style={{
              padding: "10px 20px",
              background: "#4da6ff",
              border: "none",
              borderRadius: "20px",
              color: "white",
              cursor: "pointer",
            }}
          >
            Open
          </button>
        </div>
      </div>
    </div>
  );
}

