"use client";

import { useState, useSyncExternalStore } from "react";
import { AppProvider } from "./AppContext";
import Dashboard from "./components/Dashboard";
import AddEntry from "./components/AddEntry";
import History from "./components/History";
import Settings from "./components/Settings";
import Utilities from "./components/Utilities";
import PWAInstallPrompt from "./components/PWAInstallPrompt";
import PWAUpdatePrompt from "./components/PWAUpdatePrompt";
import BrandSplash from "./components/BrandSplash";
import NativeBackHandler from "./components/NativeBackHandler";
import ShareModal from "./components/ShareModal";
import RemoteControl from "./components/RemoteControl";
import AppLockScreen, { PIN_STORAGE_KEY } from "./components/AppLockScreen";

export default function Home() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [showSplash, setShowSplash] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const hasPin = useSyncExternalStore(
    (cb) => {
      if (typeof window === "undefined") return () => {};
      window.addEventListener("my_ot_pin_changed", cb);
      return () => window.removeEventListener("my_ot_pin_changed", cb);
    },
    () => typeof window !== "undefined" && Boolean(localStorage.getItem(PIN_STORAGE_KEY)),
    () => false
  );
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [historyMonth, setHistoryMonth] = useState(currentMonth);
  const [showShareModal, setShowShareModal] = useState(false);

  return (
    <AppProvider>
      <div className="app-wrapper">
        {showSplash && <BrandSplash onComplete={() => setShowSplash(false)} />}
        {!showSplash && hasPin && !unlocked && <AppLockScreen onUnlock={() => setUnlocked(true)} />}
        <NativeBackHandler activeTab={activeTab} setActiveTab={setActiveTab} />

        {/* Main Content Area */}
        <main>
          {activeTab === "dashboard" && <Dashboard setActiveTab={setActiveTab} setShareModal={setShowShareModal} isLocked={hasPin && !unlocked} />}
          {activeTab === "add" && <AddEntry setActiveTab={setActiveTab} />}
          {activeTab === "history" && <History initialMonth={historyMonth} setActiveTab={setActiveTab} />}
          {activeTab === "settings" && <Settings />}
          {activeTab === "utilities" && (
            <Utilities
              onBack={() => setActiveTab("dashboard")}
              onViewMonth={(m) => {
                setHistoryMonth(m);
                setActiveTab("history");
              }}
            />
          )}
        </main>

        {/* Bottom Navigation */}
        {activeTab !== "utilities" && (
          <nav className="bottom-nav">
            <button className={`nav-btn ${activeTab === "dashboard" ? "active" : ""}`} onClick={() => setActiveTab("dashboard")}>
              <i className="ri-home-5-line"></i>
              <span>Home</span>
            </button>
            <button type="button" aria-label="নতুন এন্ট্রি যোগ করুন" title="নতুন এন্ট্রি" className={`nav-btn add-btn ${activeTab === "add" ? "active" : ""}`} onClick={() => setActiveTab("add")}>
              <i className="ri-add-line" aria-hidden="true"></i>
            </button>
            <button className={`nav-btn ${activeTab === "history" ? "active" : ""}`} onClick={() => setActiveTab("history")}>
              <i className="ri-file-list-3-line"></i>
              <span>History</span>
            </button>
            <button className={`nav-btn ${activeTab === "settings" ? "active" : ""}`} onClick={() => setActiveTab("settings")}>
              <i className="ri-settings-4-line"></i>
              <span>Settings</span>
            </button>
          </nav>
        )}
        <PWAUpdatePrompt />
        <PWAInstallPrompt />
        {!showSplash && <RemoteControl />}
        <ShareModal isOpen={showShareModal} onClose={() => setShowShareModal(false)} />
      </div>
    </AppProvider>
  );
}
