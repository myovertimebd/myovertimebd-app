"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";

export default function NativeBackHandler({ activeTab, setActiveTab }) {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let removeListener;
    let mounted = true;

    async function setupNative() {
      try {
        const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([
          import("@capacitor/app"),
          import("@capacitor/status-bar"),
          import("@capacitor/splash-screen"),
        ]);

        try {
          await StatusBar.setStyle({ style: Style.Dark });
          await StatusBar.setBackgroundColor({ color: "#05050a" });
        } catch {}
        try {
          await SplashScreen.hide();
        } catch {}

        const listener = await App.addListener("backButton", () => {
          if (!mounted) return;
          if (activeTab && activeTab !== "dashboard") {
            setActiveTab("dashboard");
          } else {
            App.minimizeApp?.();
          }
        });
        removeListener = () => listener.remove();
      } catch (err) {
        console.warn("Capacitor native bridge unavailable:", err);
      }
    }

    setupNative();
    return () => {
      mounted = false;
      if (removeListener) removeListener();
    };
  }, [activeTab, setActiveTab]);

  return null;
}
