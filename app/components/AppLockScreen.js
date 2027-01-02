"use client";

import { useState } from "react";
import { hashPin } from "../lib/pay.mjs";
import { useAppContext } from "../AppContext";

export const PIN_STORAGE_KEY = "my_ot_pin_hash";

export default function AppLockScreen({ onUnlock }) {
  const { settings, clearData, t } = useAppContext();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [showReset, setShowReset] = useState(false);
  const [confirmWord, setConfirmWord] = useState("");

  const pushDigit = async (digit) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setErr("");
    if (next.length === 4) {
      const savedHash = localStorage.getItem(PIN_STORAGE_KEY);
      const enteredHash = await hashPin(next);
      if (savedHash && enteredHash === savedHash) {
        onUnlock();
      } else {
        setErr(t("ভুল PIN! আবার চেষ্টা করুন।", "Incorrect PIN! Try again."));
        setTimeout(() => setPin(""), 260);
      }
    }
  };

  const handleFactoryReset = () => {
    if (confirmWord.trim().toUpperCase() !== "RESET") {
      setErr(t("নিশ্চিত করতে বড় হাতে RESET লিখুন।", "Type RESET to confirm."));
      return;
    }
    try {
      localStorage.removeItem(PIN_STORAGE_KEY);
      window.dispatchEvent(new Event("my_ot_pin_changed"));
    } catch {}
    clearData();
    onUnlock();
  };

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 99999,
      background: "radial-gradient(circle at 50% 18%, rgba(0,243,255,0.16), transparent 46%), #05070e",
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      padding: "calc(24px + env(safe-area-inset-top, 0px)) 24px calc(24px + env(safe-area-inset-bottom, 0px))",
      color: "#fff",
    }}>
      <div style={{ width: "62px", height: "62px", borderRadius: "18px", background: "rgba(0,243,255,0.12)", border: "1px solid rgba(0,243,255,0.4)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "14px" }}>
        <i className="ri-lock-password-line" style={{ fontSize: "1.9rem", color: "var(--primary)" }}></i>
      </div>
      <div style={{ fontSize: "1.12rem", fontWeight: 800, marginBottom: "4px" }}>My Overtime BD</div>
      <div style={{ fontSize: "0.78rem", color: "#9eeeff", marginBottom: "18px" }}>
        {settings.name ? `${settings.name} · ` : ""}{t("৪-ডিজিট PIN দিয়ে খুলুন", "Enter 4-digit PIN")}
      </div>

      {!showReset ? (
        <>
          <div style={{ display: "flex", gap: "14px", marginBottom: "12px" }}>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                style={{
                  width: "16px", height: "16px", borderRadius: "50%",
                  background: i < pin.length ? "var(--primary)" : "rgba(255,255,255,0.12)",
                  boxShadow: i < pin.length ? "0 0 12px var(--primary)" : "none",
                  transition: "0.18s",
                }}
              />
            ))}
          </div>

          <div style={{ minHeight: "20px", fontSize: "0.78rem", color: "#ff6b6b", fontWeight: 700, marginBottom: "14px" }}>{err}</div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 72px)", gap: "14px" }}>
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => pushDigit(d)}
                style={{ height: "62px", borderRadius: "16px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: "1.35rem", fontWeight: 800, cursor: "pointer" }}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => { setPin(""); setErr(""); }}
              style={{ height: "62px", borderRadius: "16px", background: "transparent", border: "1px solid rgba(255,255,255,0.08)", color: "#aaa", fontSize: "0.8rem", fontWeight: 700, cursor: "pointer" }}
            >
              CLR
            </button>
            <button
              type="button"
              onClick={() => pushDigit("0")}
              style={{ height: "62px", borderRadius: "16px", background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff", fontSize: "1.35rem", fontWeight: 800, cursor: "pointer" }}
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPin((p) => p.slice(0, -1))}
              style={{ height: "62px", borderRadius: "16px", background: "transparent", border: "1px solid rgba(255,255,255,0.08)", color: "#fff", fontSize: "1.2rem", cursor: "pointer" }}
            >
              ⌫
            </button>
          </div>

          <button
            type="button"
            onClick={() => { setShowReset(true); setErr(""); setConfirmWord(""); }}
            style={{ marginTop: "22px", background: "none", border: 0, color: "#94a3b8", fontSize: "0.78rem", textDecoration: "underline", cursor: "pointer" }}
          >
            {t("PIN ভুলে গেছেন? রিসেট অপশন", "Forgot PIN? Reset options")}
          </button>
        </>
      ) : (
        <div style={{ width: "100%", maxWidth: "330px", background: "rgba(255,56,56,0.08)", border: "1px solid rgba(255,56,56,0.35)", borderRadius: "16px", padding: "18px", textAlign: "center" }}>
          <div style={{ fontSize: "0.9rem", fontWeight: 800, color: "#ff7b7b", marginBottom: "8px" }}>
            {t("নিরাপত্তা সতর্কতা", "Security Notice")}
          </div>
          <p style={{ fontSize: "0.76rem", color: "#ddd", lineHeight: 1.55, marginBottom: "12px" }}>
            {t(
              "আপনার হিসাব কোনো সার্ভারে রাখা হয় না, আর অন্য কেউ আপনার বেতন যেন না দেখে, তাই PIN বাইপাস করা যায় না। রিসেট করলে এই ফোনের সব সংরক্ষিত এন্ট্রি ও PIN মুছে যাবে। পরে JSON ব্যাকআপ থেকে ফিরিয়ে আনতে পারবেন।",
              "Because your records are not kept on any server, resetting removes all saved entries and the PIN so no one else can peek at your salary. You can restore from a JSON backup afterward."
            )}
          </p>
          <input
            type="text"
            placeholder={t("এখানে RESET লিখুন", "Type RESET here")}
            value={confirmWord}
            onChange={(e) => { setConfirmWord(e.target.value); setErr(""); }}
            style={{ width: "100%", padding: "10px", borderRadius: "8px", textAlign: "center", letterSpacing: "2px", marginBottom: "10px" }}
          />
          {err && <div style={{ fontSize: "0.75rem", color: "#ff6b6b", marginBottom: "10px", fontWeight: 700 }}>{err}</div>}
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              type="button"
              onClick={() => { setShowReset(false); setErr(""); }}
              style={{ flex: 1, padding: "10px", borderRadius: "8px", border: "1px solid #444", background: "transparent", color: "#ddd", cursor: "pointer", fontWeight: 700 }}
            >
              {t("ফিরুন", "Back")}
            </button>
            <button
              type="button"
              onClick={handleFactoryReset}
              style={{ flex: 1.2, padding: "10px", borderRadius: "8px", border: 0, background: "#dc2626", color: "#fff", cursor: "pointer", fontWeight: 800 }}
            >
              {t("রিসেট করুন", "Reset All")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
