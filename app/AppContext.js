"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import CustomDialog from "./components/CustomDialog";
import { upgradeRmg2026Apprentice } from "./lib/salary-calculator.mjs";

const AppContext = createContext();

export const initialSettings = {
  name: "User",
  floor: "",
  gross: 17000,
  basic: 9180,
  house: 4590,
  medical: 1000,
  transport: 730,
  food: 1500,
  allowance: 3230,
  salaryStructure: "rmg-2026",
  bonus: 725,
  hourlyRate: 88.27,
  tiffinRate: 30,
  nightRate: 50,
  tiffinMinHours: 4,
  nightMinHours: 7,
  payDay: 7,
  savingsGoal: 10,
  holidayMultiplier: 1,
  monthlyTargetOt: 0,
  bnDigits: false,
  reminderEnabled: false,
  reminderTime: "21:00",
  lang: "bn",
};

// Upgrade legacy saved settings cleanly while keeping older 2023 figures intact.
function normalizeSettings(saved) {
  if (!saved || typeof saved !== "object") return { ...initialSettings };

  const isLegacyNoStructure = !saved.salaryStructure;
  const legacyDefaults = isLegacyNoStructure
    ? { salaryStructure: "gazette-2023", medical: 750, transport: 450, food: 1250, allowance: 2450 }
    : {};

  let merged = { ...initialSettings, ...legacyDefaults, ...saved };

  // v3.6.3: the draft data stored the apprentice wage as a lump sum; the gazette splits it.
  merged = upgradeRmg2026Apprentice(merged);
  if (Array.isArray(merged.salaryHistory)) merged.salaryHistory = merged.salaryHistory.map((record) => upgradeRmg2026Apprentice(record));

  // Upgrade older RMG 2026 saves that stored medical=0, transport=0, food=0, allowance=3230.
  if (
    merged.salaryStructure === "rmg-2026" &&
    Number(merged.gross) !== 13505 &&
    Number(merged.allowance) === 3230 &&
    Number(merged.medical) === 0 &&
    Number(merged.transport) === 0 &&
    Number(merged.food) === 0
  ) {
    merged.medical = 1000;
    merged.transport = 730;
    merged.food = 1500;
  }

  if (merged.lang !== "en" && merged.lang !== "bn") merged.lang = "bn";
  merged.tiffinMinHours = Number.isFinite(Number(merged.tiffinMinHours)) ? Math.max(0, Number(merged.tiffinMinHours)) : 4;
  merged.nightMinHours = Number.isFinite(Number(merged.nightMinHours)) ? Math.max(0, Number(merged.nightMinHours)) : 7;
  merged.payDay = Number.isFinite(Number(merged.payDay)) ? Math.max(1, Math.min(28, Math.floor(Number(merged.payDay)))) : 7;
  merged.monthlyTargetOt = Number.isFinite(Number(merged.monthlyTargetOt)) ? Math.max(0, Number(merged.monthlyTargetOt)) : 0;
  merged.bnDigits = Boolean(merged.bnDigits);
  merged.reminderEnabled = Boolean(merged.reminderEnabled);
  merged.reminderTime = typeof merged.reminderTime === "string" && /^\d{2}:\d{2}$/.test(merged.reminderTime) ? merged.reminderTime : "21:00";

  return merged;
}

const SETTINGS_KEYS = ["my_ot_settings", "sagor_pro_settings", "settings", "sagor_settings"];
const ENTRY_KEYS = ["my_ot_entries", "sagor_pro_entries", "entries", "sagor_entries"];

function makeLocalUid() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => alphabet[value % alphabet.length]).join("");
}

export function AppProvider({ children }) {
  const [settings, setSettings] = useState(initialSettings);
  const [entries, setEntries] = useState([]);
  const [editingEntry, setEditingEntry] = useState(null);
  const [uid, setUid] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [storagePersisted, setStoragePersisted] = useState(null);
  const [dialog, setDialog] = useState({ isOpen: false, title: "", message: "", type: "info", onConfirm: null, onCancel: null });

  const showDialog = useCallback((options) => new Promise((resolve) => {
    setDialog({
      isOpen: true,
      title: options.title || "Notification",
      message: options.message || "",
      type: options.type || "info",
      onConfirm: () => { setDialog((p) => ({ ...p, isOpen: false })); resolve(true); },
      onCancel: () => { setDialog((p) => ({ ...p, isOpen: false })); resolve(false); },
    });
  }), []);

  useEffect(() => {
    let active = true;

    async function loadApp() {
      try {
        // Remove obsolete weather cache from earlier builds.
        try { localStorage.removeItem("my_ot_weather_cache_v1"); } catch {}

        const savedUid =
          localStorage.getItem("my_ot_uid") ||
          localStorage.getItem("sagor_pro_uid") ||
          localStorage.getItem("uid") ||
          localStorage.getItem("user_id");

        const settingsRaw = SETTINGS_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
        const entriesRaw = ENTRY_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);

        if (settingsRaw) {
          try { setSettings(normalizeSettings(JSON.parse(settingsRaw))); }
          catch { console.warn("Saved settings could not be parsed; keeping defaults."); }
        }

        if (entriesRaw) {
          try {
            const parsed = JSON.parse(entriesRaw);
            if (Array.isArray(parsed)) setEntries(parsed);
          } catch { console.warn("Saved entries could not be parsed; keeping an empty list."); }
        }

        const permanentUid = savedUid && /^[A-Z0-9]{6}$/i.test(savedUid)
          ? savedUid.toUpperCase()
          : makeLocalUid();

        if (active && permanentUid) {
          localStorage.setItem("my_ot_uid", permanentUid);
          setUid(permanentUid);
        }

        // Request persistent local-first storage so browsers avoid evicting worker logs.
        if (navigator.storage && typeof navigator.storage.persist === "function") {
          try {
            const already = await navigator.storage.persisted?.();
            const granted = already ? true : await navigator.storage.persist();
            if (active) setStoragePersisted(Boolean(granted));
          } catch {
            if (active) setStoragePersisted(false);
          }
        }
      } catch (error) {
        console.error("Local data load failed:", error);
      } finally {
        if (active) setIsLoaded(true);
      }
    }

    loadApp();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem("my_ot_settings", JSON.stringify(settings));
      localStorage.setItem("my_ot_entries", JSON.stringify(entries));
    } catch (error) {
      console.error("Local save failed:", error);
    }
  }, [settings, entries, isLoaded]);

  const addEntry = useCallback((entry) => setEntries((prev) => [...prev, entry]), []);
  const updateEntry = useCallback((id, updated) => {
    setEntries((prev) => prev.map((entry) => (entry.id === id ? { ...entry, ...updated, id } : entry)));
  }, []);
  const deleteEntry = useCallback((id) => setEntries((prev) => prev.filter((entry) => entry.id !== id)), []);

  // Optional local daily OT reminder (zero server, zero push backend).
  useEffect(() => {
    if (!isLoaded || !settings.reminderEnabled) return;
    const checkReminder = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      if (hhmm < (settings.reminderTime || "21:00")) return;
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      try {
        if (localStorage.getItem("my_ot_last_reminder") === todayKey) return;
      } catch { return; }
      const hasWorkToday = entries.some((e) => e.date === todayKey && (!e.type || e.type === "work"));
      if (hasWorkToday) return;
      try { localStorage.setItem("my_ot_last_reminder", todayKey); } catch {}
      const title = settings.lang === "en" ? "My Overtime Reminder" : "My Overtime রিমাইন্ডার";
      const body = settings.lang === "en" ? "Have you saved today's overtime yet?" : "আজকের ওভারটাইম (OT) সেভ করেছেন কি?";
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try { new Notification(title, { body, icon: "/icon-192.png" }); return; } catch {}
      }
      showDialog({ title, message: body, type: "info" });
    };
    const id = setInterval(checkReminder, 30000);
    return () => clearInterval(id);
  }, [isLoaded, settings.reminderEnabled, settings.reminderTime, settings.lang, entries, showDialog]);

  const lang = settings.lang === "en" ? "en" : "bn";
  const setLang = useCallback((nextLang) => {
    const safe = nextLang === "en" ? "en" : "bn";
    setSettings((prev) => ({ ...prev, lang: safe }));
  }, []);
  const toggleLang = useCallback(() => {
    setSettings((prev) => ({ ...prev, lang: prev.lang === "en" ? "bn" : "en" }));
  }, []);
  const t = useCallback((bn, en) => (lang === "en" ? en : bn), [lang]);

  const importBackupData = useCallback((data) => {
    const allowedTypes = new Set([
      "work", "friday-off", "leave", "eid-bonus", "earned-leave", "advance", "deduction",
    ]);

    const isValidDate = (value) => {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const [year, month, day] = value.split("-").map(Number);
      const date = new Date(year, month - 1, day);
      return date.getFullYear() === year &&
        date.getMonth() === month - 1 &&
        date.getDate() === day;
    };

    const isValidNumber = (value) =>
      value === undefined || value === null || value === "" ||
      (Number.isFinite(Number(value)) && Math.abs(Number(value)) <= 1000000000);

    if (
      !data ||
      typeof data !== "object" ||
      Array.isArray(data) ||
      data.app !== "My Overtime" ||
      !data.settings ||
      typeof data.settings !== "object" ||
      Array.isArray(data.settings) ||
      !Array.isArray(data.entries) ||
      data.entries.length > 100000
    ) {
      return { success: false, message: "ব্যাকআপ ফাইলের কাঠামো সঠিক নয়।" };
    }

    for (const entry of data.entries) {
      if (
        !entry ||
        typeof entry !== "object" ||
        Array.isArray(entry) ||
        !isValidDate(entry.date) ||
        (entry.type !== undefined && !allowedTypes.has(entry.type)) ||
        !isValidNumber(entry.ot) ||
        !isValidNumber(entry.friday) ||
        !isValidNumber(entry.amount) ||
        (entry.tiffin !== undefined && typeof entry.tiffin !== "boolean") ||
        (entry.night !== undefined && typeof entry.night !== "boolean")
      ) {
        return {
          success: false,
          message: "ব্যাকআপে ভুল বা অসম্পূর্ণ Entry পাওয়া গেছে। বর্তমান ডেটা অপরিবর্তিত আছে।",
        };
      }
    }

    setSettings(normalizeSettings(data.settings));
    setEntries(data.entries);
    return { success: true, message: "ডেটা পুনরুদ্ধার হয়েছে।" };
  }, []);

  const clearData = useCallback(() => { setSettings(initialSettings); setEntries([]); }, []);

  return (
    <AppContext.Provider
      value={{
        settings,
        setSettings,
        entries,
        uid,
        isLoaded,
        storagePersisted,
        lang,
        setLang,
        toggleLang,
        t,
        addEntry,
        updateEntry,
        deleteEntry,
        editingEntry,
        setEditingEntry,
        importBackupData,
        clearData,
        showDialog,
      }}
    >
      {children}
      <CustomDialog {...dialog} />
    </AppContext.Provider>
  );
}

export const useAppContext = () => useContext(AppContext);
