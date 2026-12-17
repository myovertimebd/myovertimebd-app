"use client";

import { useEffect } from "react";

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    // Skip Service Worker inside native Capacitor Android/iOS APK bundle.
    if (window.Capacitor?.isNativePlatform?.()) return;

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js?v=330", { scope: "/" });
        await registration.update();
      } catch (error) {
        console.error("Service worker registration failed:", error);
      }
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);
  return null;
}
