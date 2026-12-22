"use client";

import { useEffect, useState } from "react";

export default function PWAUpdatePrompt() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return undefined;
    // Native Capacitor builds are updated through their APK/Play Store channel.
    if (window.Capacitor?.isNativePlatform?.()) return undefined;

    let hadController = Boolean(navigator.serviceWorker.controller);
    const onControllerChange = () => {
      // A first-ever SW install is not an update. Only prompt existing PWA users
      // after a new worker takes control of their page.
      if (hadController) setShow(true);
      hadController = true;
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    let cancelled = false;
    navigator.serviceWorker.ready.then((registration) => {
      if (!cancelled) return registration.update().catch(() => {});
      return undefined;
    }).catch(() => {});

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  const reloadToUpdate = () => {
    window.location.reload();
  };

  if (!show) return null;

  return (
    <div className="pwa-update-banner" role="status" aria-live="polite">
      <div className="pwa-update-content">
        <i className="ri-refresh-line" aria-hidden="true"></i>
        <span>নতুন ভার্সন প্রস্তুত। আপডেট ব্যবহার করতে রিলোড করুন।</span>
      </div>
      <button type="button" onClick={reloadToUpdate}>রিলোড</button>
      <style jsx>{`
        .pwa-update-banner {
          position: fixed;
          top: max(env(safe-area-inset-top, 0px), 10px);
          left: 10px;
          right: 10px;
          background: #00e5ff;
          color: #000;
          padding: 12px 16px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          z-index: 10000;
          box-shadow: 0 4px 20px rgba(0, 229, 255, 0.3);
          animation: slideIn 0.35s ease;
        }
        .pwa-update-content {
          display: flex;
          align-items: center;
          gap: 10px;
          font-weight: 600;
          font-size: 14px;
        }
        button {
          flex: 0 0 auto;
          background: #000;
          color: #fff;
          border: none;
          padding: 8px 12px;
          border-radius: 8px;
          font-weight: bold;
          cursor: pointer;
        }
        @keyframes slideIn {
          from { transform: translateY(-100px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .pwa-update-banner { animation: none; }
        }
      `}</style>
    </div>
  );
}
