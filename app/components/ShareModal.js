"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";

export default function ShareModal({ isOpen, onClose }) {
  const appUrl = useSyncExternalStore(
    () => () => {},
    () => `${window.location.origin}/`,
    () => ""
  );
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    if (!isOpen || !appUrl) return undefined;
    let active = true;
    // 100% offline, camera-scannable QR generation (no external api.qrserver.com leak).
    QRCode.toDataURL(appUrl, {
      width: 200,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#050505", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => { active = false; };
  }, [isOpen, appUrl]);

  if (!isOpen) return null;

  const handleCopy = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(appUrl).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }).catch(() => {});
    }
  };

  return (
    <div className="modal-overlay" style={{
      position: "fixed", top: 0, left: 0, width: "100%", height: "100%",
      background: "rgba(0,0,0,0.85)", backdropFilter: "blur(10px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 10000, padding: "20px", animation: "fade-in 0.3s ease",
    }}>
      <div className="share-card glass-card animate-slide-up" style={{
        background: "linear-gradient(135deg, rgba(255,255,255,0.05), rgba(0,0,0,0.85))",
        border: "1px solid rgba(255,255,255,0.12)", borderRadius: "24px",
        padding: "28px", maxWidth: "400px", width: "100%", textAlign: "center",
        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.6)",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
          <h2 style={{ fontSize: "1.2rem", fontWeight: "bold", color: "var(--primary)", margin: 0 }}>
            <i className="ri-qr-code-fill"></i> Share App
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{ background: "rgba(255,255,255,0.08)", border: "none", color: "#fff", width: "30px", height: "30px", borderRadius: "50%", cursor: "pointer" }}
          >
            <i className="ri-close-line"></i>
          </button>
        </div>

        <div className="qr-container" style={{
          background: "#fff", padding: "14px", borderRadius: "16px",
          display: "inline-flex", alignItems: "center", justifyContent: "center",
          marginBottom: "18px", boxShadow: "0 0 30px rgba(0,243,255,0.22)",
          minWidth: "228px", minHeight: "228px",
        }}>
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="Offline QR Code for My Overtime" width={200} height={200} style={{ display: "block", width: "200px", height: "200px" }} />
          ) : (
            <span style={{ color: "#111", fontSize: "0.8rem" }}>Generating QR...</span>
          )}
        </div>

        <p style={{ fontSize: "0.88rem", color: "#ccc", marginBottom: "16px", lineHeight: "1.5" }}>
          Scan with your phone camera to open &amp; <b>install the app</b>. Generated <b>100% offline</b> — zero tracking.
        </p>

        <div className="link-box" style={{
          background: "rgba(255,255,255,0.05)", padding: "10px 12px", borderRadius: "12px",
          display: "flex", alignItems: "center", gap: "10px", marginBottom: "12px",
          border: "1px solid rgba(255,255,255,0.1)",
        }}>
          <span style={{ fontSize: "0.78rem", color: "#aaa", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", flex: 1 }}>
            {appUrl}
          </span>
          <button
            onClick={handleCopy}
            style={{
              background: copied ? "#4ade80" : "var(--primary)",
              border: "none", color: "#000", padding: "6px 12px", borderRadius: "8px",
              fontSize: "0.8rem", fontWeight: "bold", cursor: "pointer",
            }}
          >
            {copied ? <i className="ri-check-line"></i> : "Copy"}
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", justifyContent: "center", opacity: 0.75, fontSize: "0.76rem", color: "#9fe8cb" }}>
          <i className="ri-shield-check-line"></i>
          <span>Local QR · No external API request</span>
        </div>
      </div>

      <style jsx>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slide-up { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .animate-slide-up { animation: slide-up 0.35s ease-out; }
      `}</style>
    </div>
  );
}
