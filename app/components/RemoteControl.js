"use client";

import { useEffect, useState } from "react";
import { useAppContext } from "../AppContext";
import {
  APP_VERSION, REMOTE_API, APK_DOWNLOAD_URL,
  INSTALL_ID_KEY, PING_DAY_KEY, STATS_OFF_KEY, SEEN_NOTICES_KEY, UPDATE_SNOOZE_KEY, TICKER_KEY, TICKER_EVENT,
  pickUpdate, pickNotice, pickTicker, localDay, newInstallId, buildPingBody,
} from "../lib/remote.mjs";

// Shown on top of the app when the owner publishes a new version or a notice in the admin panel.
// Works in the browser/PWA and inside the Android APK. Fails silently when offline.

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function fetchWithTimeout(url, options, ms = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export default function RemoteControl() {
  const { t, settings } = useAppContext();
  const lang = settings?.lang === "en" ? "en" : "bn";
  const [update, setUpdate] = useState(null);
  const [notice, setNotice] = useState(null);
  const [channel, setChannel] = useState("pwa");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    let cancelled = false;
    const isNative = Boolean(window.Capacitor?.isNativePlatform?.());
    const ch = isNative ? "apk" : "pwa";

    const run = async () => {
      if (cancelled || navigator.onLine === false) return;
      setChannel(ch);

      // 1) Update + notice check (reads public information only).
      try {
        const response = await fetchWithTimeout(`${REMOTE_API}/app-config`, { method: "GET", cache: "no-store", credentials: "omit" });
        if (response.ok && !cancelled) {
          const config = await response.json();
          const found = pickUpdate(config, ch, APP_VERSION);
          const today = localDay();
          const snooze = readJson(UPDATE_SNOOZE_KEY, null);
          const snoozed = found && snooze && snooze.version === found.version && snooze.day === today;
          if (found && !snoozed) setUpdate(found);
          const fresh = pickNotice(config, lang, readJson(SEEN_NOTICES_KEY, []));
          if (fresh) setNotice(fresh);
          // Home-screen running line: keep the owner's published text for offline use,
          // and drop it again as soon as the owner stops it.
          try {
            const ticker = pickTicker(config);
            if (ticker) localStorage.setItem(TICKER_KEY, JSON.stringify(ticker));
            else localStorage.removeItem(TICKER_KEY);
            window.dispatchEvent(new Event(TICKER_EVENT));
          } catch {}
        }
      } catch {
        // Offline or server unavailable: the app keeps working exactly as before.
      }

      // 2) Anonymous once-a-day check-in: random install id + channel + version. Nothing else.
      try {
        if (cancelled || localStorage.getItem(STATS_OFF_KEY) === "1") return;
        const today = localDay();
        if (localStorage.getItem(PING_DAY_KEY) === today) return;
        let id = localStorage.getItem(INSTALL_ID_KEY);
        if (!id || !/^[0-9a-f]{32}$/.test(id)) {
          id = newInstallId();
          localStorage.setItem(INSTALL_ID_KEY, id);
        }
        const response = await fetchWithTimeout(`${REMOTE_API}/ping`, {
          method: "POST",
          // text/plain keeps this a "simple" request (no CORS preflight round-trip).
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: buildPingBody(id, ch, APP_VERSION),
          cache: "no-store",
          credentials: "omit",
        });
        if (response.ok) localStorage.setItem(PING_DAY_KEY, today);
      } catch {
        // Try again on the next app open.
      }
    };

    // Mounted after the splash screen; a short delay lets saved settings (language) load first.
    const timer = setTimeout(run, 800);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // The check runs once per app open; a language switch must not trigger it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const snoozeUpdate = () => {
    try {
      localStorage.setItem(UPDATE_SNOOZE_KEY, JSON.stringify({ version: update.version, day: localDay() }));
    } catch {}
    setUpdate(null);
  };

  const updateWebNow = async () => {
    setBusy(true);
    try {
      localStorage.setItem(UPDATE_SNOOZE_KEY, JSON.stringify({ version: update.version, day: localDay() }));
      const registration = await navigator.serviceWorker?.getRegistration?.();
      await registration?.update?.();
    } catch {}
    window.location.reload();
  };

  const closeNotice = () => {
    try {
      const seen = readJson(SEEN_NOTICES_KEY, []);
      const next = [...(Array.isArray(seen) ? seen : []).map(String).filter((x) => x !== notice.id), notice.id].slice(-40);
      localStorage.setItem(SEEN_NOTICES_KEY, JSON.stringify(next));
    } catch {}
    setNotice(null);
  };

  if (!update && !notice) return null;

  const overlay = {
    position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(10px)",
    display: "flex", justifyContent: "center", alignItems: "center", zIndex: 10001, padding: "16px",
  };
  const card = { width: "100%", maxWidth: "400px", padding: "28px 22px", textAlign: "center", maxHeight: "85vh", overflowY: "auto" };
  const primaryBtn = {
    display: "inline-block", padding: "12px 24px", borderRadius: "10px", border: "none", textDecoration: "none",
    background: "linear-gradient(135deg, var(--primary), var(--secondary))", color: "#fff", fontWeight: "bold", cursor: "pointer", width: "auto",
  };
  const ghostBtn = { padding: "12px 20px", borderRadius: "10px", border: "1px solid #444", color: "#aaa", background: "none", cursor: "pointer" };

  if (update) {
    return (
      <div className="modal-overlay" style={overlay} role="dialog" aria-modal="true" aria-labelledby="remote-update-title">
        <div className="glass-card animate-pop" style={{ ...card, border: "1px solid rgba(0,229,255,0.35)" }}>
          <div style={{ fontSize: "3.2rem", color: "var(--secondary)", marginBottom: "10px" }}>
            <i className="ri-download-cloud-2-line" aria-hidden="true"></i>
          </div>
          <h2 id="remote-update-title" style={{ color: "var(--secondary)", marginBottom: "8px", fontSize: "1.35rem", fontWeight: 800 }}>
            {t("নতুন ভার্সন এসেছে", "New version available")}
          </h2>
          <p style={{ color: "#e5e7eb", marginBottom: "6px", fontWeight: 700 }}>
            v{APP_VERSION} → v{update.version}
          </p>
          {update.notes && (
            <p style={{ color: "var(--text-muted)", lineHeight: 1.6, marginBottom: "10px", whiteSpace: "pre-line", fontSize: "0.88rem" }}>{update.notes}</p>
          )}
          <p style={{ color: "#9ca3af", lineHeight: 1.5, marginBottom: "20px", fontSize: "0.78rem" }}>
            {channel === "apk"
              ? t("ডাউনলোড শেষে ফাইলটি খুলে Install/Update চাপুন। আপনার সব হিসাব আগের মতোই থাকবে। সাবধানতার জন্য আগে Settings থেকে Backup নিয়ে রাখতে পারেন।", "After the download, open the file and tap Install/Update. Your records stay as they are. To be safe you can take a Backup from Settings first.")
              : t("আপডেট চাপলে অ্যাপ একবার রিলোড হবে। আপনার সব হিসাব আগের মতোই থাকবে।", "The app reloads once. Your records stay as they are.")}
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap" }}>
            <button type="button" onClick={snoozeUpdate} style={ghostBtn}>{t("পরে", "Later")}</button>
            {channel === "apk" ? (
              <a href={APK_DOWNLOAD_URL} target="_blank" rel="noopener noreferrer" onClick={snoozeUpdate} style={primaryBtn}>
                {t("ডাউনলোড করুন", "Download")}
              </a>
            ) : (
              <button type="button" onClick={updateWebNow} disabled={busy} style={primaryBtn}>
                {busy ? t("আপডেট হচ্ছে…", "Updating…") : t("এখনই আপডেট", "Update now")}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" style={overlay} role="dialog" aria-modal="true" aria-labelledby="remote-notice-title">
      <div className="glass-card animate-pop" style={{ ...card, border: "1px solid rgba(255,215,0,0.3)" }}>
        <div style={{ fontSize: "3rem", color: "#ffd700", marginBottom: "10px" }}>
          <i className="ri-notification-3-line" aria-hidden="true"></i>
        </div>
        <h2 id="remote-notice-title" style={{ color: "#ffd700", marginBottom: "10px", fontSize: "1.25rem", fontWeight: 800 }}>{notice.title}</h2>
        <p style={{ color: "#e5e7eb", lineHeight: 1.65, marginBottom: "22px", whiteSpace: "pre-line", fontSize: "0.92rem" }}>{notice.body}</p>
        <button type="button" onClick={closeNotice} style={primaryBtn}>{t("ঠিক আছে", "OK")}</button>
      </div>
    </div>
  );
}
