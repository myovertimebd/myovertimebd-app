"use client";

import { useEffect, useState } from "react";

export default function BrandSplash({ onComplete }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setFading(true), 1150);
    const t2 = setTimeout(() => {
      if (onComplete) onComplete();
    }, 1500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onComplete]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        background: "radial-gradient(circle at 25% 20%, rgba(0, 243, 255, 0.14), transparent 45%), radial-gradient(circle at 80% 80%, rgba(189, 0, 255, 0.16), transparent 45%), #05050a",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: "24px",
        opacity: fading ? 0 : 1,
        transition: "opacity 0.35s ease",
        pointerEvents: fading ? "none" : "auto",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icon-192.png"
        alt="My Overtime BD"
        style={{
          width: "96px",
          height: "96px",
          borderRadius: "24px",
          boxShadow: "0 0 36px rgba(0, 243, 255, 0.4)",
          marginBottom: "18px",
        }}
      />
      <div style={{ fontSize: "1.65rem", fontWeight: 800, color: "#fff", letterSpacing: "0.04em" }}>
        My Overtime <span style={{ color: "var(--primary)" }}>BD</span>
      </div>
      <div style={{ fontSize: "0.85rem", color: "#9eeeff", marginTop: "6px", fontWeight: 500 }}>
        RMG Salary, Overtime & Pay Slip
      </div>
      <div style={{ fontSize: "0.72rem", color: "rgba(255,255,255,0.55)", marginTop: "18px", letterSpacing: "0.08em", textTransform: "uppercase" }}>
        100% Offline • No Login • On-Device
      </div>
    </div>
  );
}
