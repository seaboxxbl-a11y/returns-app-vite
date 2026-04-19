import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, doc, getDocs, updateDoc } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";

function resolveDeliveryDownloadUrl(d: any): string {
  return String(
    d.logidisPhotoUrl ||
      d.fileUrl ||
      d.fileURL ||
      d.pdfUrl ||
      d.downloadURL ||
      d.url ||
      "",
  ).trim();
}

export default function DeliveryDashboard() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<"ALL" | "SIGNED" | "PENDING">("ALL");
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [signed, setSigned] = useState(0);
  const [pending, setPending] = useState(0);
  const [driverStats, setDriverStats] = useState<
    Record<string, { total: number; signed: number; pending: number }>
  >({});
  const [openDriver, setOpenDriver] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      const snapshot = await getDocs(collection(db, "deliveries_v3"));

      let totalCount = 0;
      let signedCount = 0;
      let pendingCount = 0;

      const stats: Record<string, { total: number; signed: number; pending: number }> =
        {};

      const rows: any[] = [];

      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        rows.push({ id: docSnap.id, ...d });
        totalCount++;

        if (
          (d.status && String(d.status).toLowerCase().trim() === "signed") ||
          d.clientSigned === true
        ) {
          signedCount++;
        } else {
          pendingCount++;
        }

        const driver = String(d.driverName ?? d.driver ?? "Unknown").trim() || "Unknown";

        if (!stats[driver]) {
          stats[driver] = { total: 0, signed: 0, pending: 0 };
        }

        stats[driver].total += 1;

        if (
          (d.status && String(d.status).toLowerCase().trim() === "signed") ||
          d.clientSigned === true
        ) {
          stats[driver].signed += 1;
        } else {
          stats[driver].pending += 1;
        }
      });

      setTotal(totalCount);
      setSigned(signedCount);
      setPending(pendingCount);
      setDriverStats(stats);
      setDeliveries(rows);
    };

    void fetchData();
  }, []);

  const filteredDeliveries = deliveries.filter((d: any) => {
    if (statusFilter === "ALL") return true;
    const isSignedRow =
      (d.status && String(d.status).toLowerCase().trim() === "signed") ||
      d.clientSigned === true;
    if (statusFilter === "SIGNED") return isSignedRow;
    if (statusFilter === "PENDING") return !isSignedRow;
    return true;
  });

  const searchedDeliveries = filteredDeliveries.filter((d: any) => {
    const text = search.toLowerCase().trim();
    if (!text) return true;
    const inv = String(d.invoiceNumber ?? d.invoice ?? "").toLowerCase();
    const cl = String(d.clientName ?? d.client ?? "").toLowerCase();
    return inv.includes(text) || cl.includes(text);
  });

  const groupedDeliveries = searchedDeliveries.reduce((acc: Record<string, any[]>, d: any) => {
    const raw = d.date ?? d.uploadedAt ?? d.createdAt;
    let date = "No Date";
    if (raw != null && raw !== "") {
      const dt =
        raw && typeof raw.toDate === "function"
          ? raw.toDate()
          : new Date(raw as string | number);
      if (!Number.isNaN(dt.getTime())) {
        date = dt.toLocaleDateString("en-GB");
      }
    }

    if (!acc[date]) acc[date] = [];
    acc[date].push(d);

    return acc;
  }, {} as Record<string, any[]>);

  const driverSigningWindowStats = Object.values(
    deliveries.reduce((acc: any, d: any) => {
      const driverName =
        d.driverName ||
        d.driver ||
        d.createdBy ||
        d.userName ||
        "Unknown";
      const driver = String(driverName).trim() || "Unknown";

      if (!acc[driver]) {
        acc[driver] = {
          driver,
          times: [],
        };
      }

      const at = d.signedAt ?? d.clientSignedAt ?? d.completedAt;
      if (at) {
        const dt =
          at && typeof at.toDate === "function"
            ? at.toDate()
            : new Date(at as string | number);
        acc[driver].times.push(dt);
      }

      return acc;
    }, {}),
  ).map((d: any) => {
    const sorted = [...d.times].sort((a: Date, b: Date) => a.getTime() - b.getTime());

    const first = sorted[0];
    const last = sorted[sorted.length - 1];

    const duration =
      first && last ? Math.round((last.getTime() - first.getTime()) / 60000) : 0;

    return {
      driver: d.driver,
      first,
      last,
      duration,
      count: d.times.length,
    };
  });

  const summaryStats = (() => {
    const signed = deliveries.filter(
      (d: any) =>
        (d.status && String(d.status).toLowerCase().trim() === "signed") ||
        d.clientSigned === true,
    );

    const durations = signed
      .map((d: any) => {
        if (!d.signedAt || !d.uploadedAt) return null;

        const startRaw = d.uploadedAt;
        const endRaw = d.signedAt;
        const start =
          startRaw && typeof startRaw.toDate === "function"
            ? startRaw.toDate().getTime()
            : new Date(startRaw).getTime();
        const end =
          endRaw && typeof endRaw.toDate === "function"
            ? endRaw.toDate().getTime()
            : new Date(endRaw).getTime();

        if (!Number.isFinite(start) || !Number.isFinite(end)) return null;

        return (end - start) / 60000;
      })
      .filter(Boolean) as number[];

    const avgTime =
      durations.length > 0
        ? Math.round(durations.reduce((a: number, b: number) => a + b, 0) / durations.length)
        : 0;

    const completionRate =
      deliveries.length > 0 ? Math.round((signed.length / deliveries.length) * 100) : 0;

    return {
      total: deliveries.length,
      signed: signed.length,
      avgTime,
      completionRate,
    };
  })();

  const handleDownload = async (d: any) => {
    const isSigned =
      (d.status && String(d.status).toLowerCase().trim() === "signed") ||
      d.clientSigned === true;

    if (!isSigned) return;

    const url = resolveDeliveryDownloadUrl(d);

    if (!url) {
      console.warn("Missing URL for:", d);
      return;
    }

    try {
      const link = document.createElement("a");
      link.href = url;
      link.download = "";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      if (d.id) {
        const ts = Date.now();
        await updateDoc(doc(db, "deliveries_v3", d.id), {
          downloadedAt: ts,
        });
        setDeliveries((prev) =>
          prev.map((x: any) => (x.id === d.id ? { ...x, downloadedAt: ts } : x)),
        );
      }
    } catch (err) {
      console.error("Download failed", err);
    }
  };

  const handleBatchOpenSigned = () => {
    let delay = 0;
    let count = 0;

    alert("PDFs will open in multiple tabs. Please allow popups.");

    deliveries.forEach((d) => {
      const isSigned =
        (d.status && String(d.status).toLowerCase().trim() === "signed") ||
        d.clientSigned === true;

      const url = resolveDeliveryDownloadUrl(d);

      if (!isSigned || !url || d.downloadedAt) return;

      setTimeout(() => {
        window.open(url, "_blank");
      }, delay);

      delay += 400;
      count++;
    });

    setTimeout(() => {
      alert(`Opening ${count} PDFs...`);
    }, 300);
  };

  const formatDateTime = (date: Date) =>
    date.toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div
      style={{
        padding: "20px",
        background: "#f5f7fb",
        minHeight: "100vh",
      }}
    >
      <div
        style={{
          margin: "-20px -20px 24px -20px",
          padding: "28px 24px",
          background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 45%, #1e3a8a 100%)",
          color: "#ffffff",
          boxShadow: "0 6px 24px rgba(30, 58, 138, 0.28)",
          position: "relative",
        }}
      >
        <button
          type="button"
          onClick={() => void navigate("/")}
          style={{
            background: "none",
            border: "none",
            color: "white",
            textDecoration: "underline",
            cursor: "pointer",
            fontSize: 14,
            position: "absolute",
            left: 20,
            top: 20,
          }}
        >
          Return to homepage
        </button>
        <h1 style={{ fontSize: "1.75rem", fontWeight: 700, margin: 0 }}>Delivery Dashboard</h1>
        <p style={{ margin: "8px 0 0 0", opacity: 0.92, fontSize: "15px" }}>
          Overview of deliveries performance
        </p>
      </div>
      <button
        type="button"
        onClick={handleBatchOpenSigned}
        style={{
          padding: "12px 20px",
          backgroundColor: "#1976d2",
          color: "white",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer",
          marginBottom: "15px",
        }}
      >
        Open All Signed PDFs
      </button>
      <div
        style={{
          display: "flex",
          gap: 20,
          marginBottom: 20,
          flexWrap: "wrap",
        }}
      >
        <div>
          <strong>Total:</strong> {summaryStats.total}
        </div>
        <div>
          <strong>Signed:</strong> {summaryStats.signed}
        </div>
        <div>
          <strong>Avg Time:</strong> {summaryStats.avgTime} min
        </div>
        <div>
          <strong>Completion:</strong> {summaryStats.completionRate}%
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "15px",
          marginTop: "20px",
        }}
      >
        <div
          onClick={() => setStatusFilter("ALL")}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-2px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
          }}
          style={{
            background: "#ffffff",
            borderRadius: "12px",
            padding: "20px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
            display: "flex",
            flexDirection: "column",
            gap: "5px",
            minWidth: "140px",
            flex: "1 1 140px",
            borderTop: "4px solid #2563eb",
            transition: "0.2s",
            cursor: "pointer",
          }}
        >
          <strong>Total</strong>
          <span style={{ fontSize: "22px", fontWeight: "bold", color: "#2563eb" }}>
            {total}
          </span>
        </div>
        <div
          onClick={() => setStatusFilter("SIGNED")}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-2px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
          }}
          style={{
            background: "#ffffff",
            borderRadius: "12px",
            padding: "20px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
            display: "flex",
            flexDirection: "column",
            gap: "5px",
            minWidth: "140px",
            flex: "1 1 140px",
            borderTop: "4px solid #16a34a",
            transition: "0.2s",
            cursor: "pointer",
          }}
        >
          <strong>Signed</strong>
          <span style={{ fontSize: "22px", fontWeight: "bold", color: "#16a34a" }}>
            {signed}
          </span>
        </div>
        <div
          onClick={() => setStatusFilter("PENDING")}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-2px)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
          }}
          style={{
            background: "#ffffff",
            borderRadius: "12px",
            padding: "20px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
            display: "flex",
            flexDirection: "column",
            gap: "5px",
            minWidth: "140px",
            flex: "1 1 140px",
            borderTop: "4px solid #ea580c",
            transition: "0.2s",
            cursor: "pointer",
          }}
        >
          <strong>Pending</strong>
          <span style={{ fontSize: "22px", fontWeight: "bold", color: "#ea580c" }}>
            {pending}
          </span>
        </div>
      </div>

      <h2
        style={{
          marginTop: "24px",
          fontSize: "18px",
          fontWeight: "600",
          marginBottom: "10px",
        }}
      >
        Deliveries ({searchedDeliveries.length})
      </h2>
      <div
        style={{
          background: "#ffffff",
          borderRadius: "12px",
          padding: "16px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
          marginBottom: "20px",
          maxHeight: "480px",
          overflowY: "auto",
        }}
      >
        <input
          type="text"
          placeholder="Search invoice or client..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            padding: "10px",
            width: "100%",
            marginBottom: "15px",
            borderRadius: "8px",
            border: "1px solid #ccc",
            boxSizing: "border-box",
          }}
        />
        {searchedDeliveries.length === 0 ? (
          <p style={{ margin: 0, color: "#64748b" }}>No deliveries in this view.</p>
        ) : (
          Object.entries(groupedDeliveries).map(([date, items]) => (
            <div key={date}>
              <h3 style={{ marginTop: "20px", marginBottom: "8px", fontSize: "16px" }}>{date}</h3>

              {items.map((d: any) => {
                const isDownloaded = !!d.downloadedAt;
                const isLogidisDash = (d.deliveryType ?? "normal") === "logidis";

                return (
                  <div
                    key={d.id}
                    style={{ padding: "10px", borderBottom: "1px solid #eee" }}
                  >
                    <strong>{String(d.invoiceNumber ?? d.invoice ?? d.id ?? "—")}</strong>
                    {" - "}
                    {String(d.clientName ?? d.client ?? "—")}

                    <div>
                      {isLogidisDash ? (
                        <>
                          Proof:{" "}
                          {d.logidisPhotoUrl ? "✅ Uploaded" : "🟠 Awaiting Proof"}
                          {" · "}
                          {isDownloaded ? "✅ Downloaded" : "🟠 Pending Download"}
                        </>
                      ) : (
                        <>Status: {isDownloaded ? "✅ Downloaded" : "🟠 Pending Download"}</>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDownload(d)}
                      style={{ marginTop: "5px", cursor: "pointer" }}
                    >
                      Download
                    </button>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>

      <h2
        style={{
          marginTop: "30px",
          fontSize: "18px",
          fontWeight: "600",
          marginBottom: "10px",
        }}
      >
        Driver Performance
      </h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "15px",
          marginTop: "15px",
        }}
      >
        {Object.entries(driverStats).map(([driver, s]) => (
          <div
            key={driver}
            style={{
              background: "#ffffff",
              borderRadius: "12px",
              padding: "16px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
              marginBottom: "12px",
            }}
          >
            <h3 style={{ marginBottom: "10px", fontWeight: "600" }}>{driver}</h3>
            <p>
              <strong>Total:</strong> {s.total}
            </p>
            <p style={{ color: "green" }}>
              <strong>Signed:</strong> {s.signed}
            </p>
            <p style={{ color: "orange" }}>
              <strong>Pending:</strong> {s.pending}
            </p>
          </div>
        ))}
      </div>

      <h3 style={{ marginTop: "20px", fontSize: "16px", fontWeight: "600", marginBottom: "8px" }}>
        Signing windows
      </h3>
      <div style={{ marginTop: "8px" }}>
        {driverSigningWindowStats.map((stats: any) => {
          const driver = stats.driver;
          return (
            <div key={driver} style={{ marginBottom: 10 }}>
              <div
                onClick={() => setOpenDriver(openDriver === driver ? null : driver)}
                style={{ cursor: "pointer", fontWeight: "bold" }}
              >
                ▶ {driver} ({stats.count} deliveries)
              </div>
              {openDriver === driver && (
                <div style={{ paddingLeft: 12 }}>
                  First Delivery Time:{" "}
                  {stats.first ? formatDateTime(stats.first) : "-"}
                  <br />
                  Last Delivery Time:{" "}
                  {stats.last ? formatDateTime(stats.last) : "-"}
                  <br />
                  Total Route Duration: {stats.duration} min
                  <br />
                  Total Deliveries Completed: {stats.count}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
