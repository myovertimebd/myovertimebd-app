"use client";

import { useEffect, useState } from "react";
import { useAppContext } from "../AppContext";

export default function PWAInstallPrompt() {
  const { showDialog, t } = useAppContext();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    if (standalone || localStorage.getItem("pwa_install_dismissed") === "1") return;

    const handler = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) {
      const deviceOS = /iPad|iPhone|iPod/.test(window.navigator.userAgent) ? "ios" : "android";
      await showDialog({
        title: t("অ্যাপ ইনস্টল করুন", "Install App"),
        message: deviceOS === "ios"
          ? t("Safari-এর Share বাটনে চাপুন, তারপর Add to Home Screen নির্বাচন করুন।", "Tap Share in Safari, then choose Add to Home Screen.")
          : t("Chrome-এর ⋮ মেনু খুলে Install app অথবা Add to Home screen নির্বাচন করুন।", "Open Chrome's ⋮ menu and tap Install app or Add to Home screen."),
        type: "info",
      });
      return;
    }
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setShow(false);
  };

  const dismiss = () => {
    localStorage.setItem("pwa_install_dismissed", "1");
    setShow(false);
  };

  if (!show) return null;
  return (
    <div style={{ position: "fixed", bottom: "calc(90px + env(safe-area-inset-bottom, 0px))", left: "50%", transform: "translateX(-50%)", width: "calc(100% - 40px)", maxWidth: "460px", background: "rgba(10,10,12,0.97)", border: "1px solid rgba(0,243,255,0.3)", borderRadius: "18px", padding: "18px", zIndex: 5000, boxShadow: "0 10px 40px rgba(0,0,0,0.3)" }}>
      <div style={{ color: "#fff", fontWeight: 800, marginBottom: "6px" }}>{t("My Overtime অ্যাপ ইনস্টল করুন", "Install My Overtime App")}</div>
      <p style={{ color: "#aaa", fontSize: "0.85rem", marginBottom: "14px" }}>{t("হোম স্ক্রিন থেকে দ্রুত খুলুন এবং অ্যাপের মতো ব্যবহার করুন।", "Launch quickly from your home screen and use it offline.")}</p>
      <div style={{ display: "flex", gap: "10px" }}>
        <button onClick={dismiss} style={{ flex: 1, padding: "11px", background: "none", border: "1px solid #444", borderRadius: "9px", color: "#aaa" }}>{t("পরে", "Later")}</button>
        <button onClick={handleInstall} style={{ flex: 1.5, padding: "11px", background: "linear-gradient(135deg, var(--primary), var(--secondary))", border: 0, borderRadius: "9px", color: "#111", fontWeight: 800 }}>{t("ইনস্টল করুন", "Install")}</button>
      </div>
    </div>
  );
}
