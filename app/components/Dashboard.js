"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import { useAppContext } from "../AppContext";
import {
  BN_MONTHS,
  DEFAULT_PRAYERS_DHAKA,
  calculateMonth,
  formatDigits,
  getAutoBills,
  getBanglaDate,
  buildTickerText,
  getNextPrayerKey,
  getPaydayCountdown,
  isEidAzhaSeason,
  makeEntryId,
  settingsForMonth,
  toBnDigits,
} from "../lib/pay.mjs";
import { TICKER_KEY, TICKER_EVENT } from "../lib/remote.mjs";

const PRAYER_CACHE_KEY = "my_ot_prayer_cache_v1";

// Render only inline <b> markers as React elements.
function renderInlineBold(value) {
  return String(value || "").split(/(<b>|<\/b>)/g).reduce((parts, token) => {
    if (token === "<b>") parts.push({ type: "open" });
    else if (token === "</b>") parts.push({ type: "close" });
    else if (token) parts.push({ type: "text", value: token });
    return parts;
  }, []).reduce((nodes, part, index, parts) => {
    if (part.type !== "text") return nodes;
    const isBold = parts.slice(0, index).filter((item) => item.type === "open").length > parts.slice(0, index).filter((item) => item.type === "close").length;
    nodes.push(isBold ? <b key={index}>{part.value}</b> : part.value);
    return nodes;
  }, []);
}

function readCachedJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? { ...fallback, ...parsed, isLive: false } : fallback;
  } catch {
    return fallback;
  }
}

export default function Dashboard({ setActiveTab, setShareModal, isLocked = false }) {
  const { settings, entries, addEntry, showDialog, lang, toggleLang, t } = useAppContext();
  const [date, setDate] = useState("");
  const [bnDateText, setBnDateText] = useState("");
  const [prayers, setPrayers] = useState(DEFAULT_PRAYERS_DHAKA);
  const [showBalance, setShowBalance] = useState(true);

  const handleToggleBalance = () => {
    setShowBalance((prev) => !prev);
  };

  const nowDate = new Date();
  const currentMonth = nowDate.getMonth();
  const currentYear = nowDate.getFullYear();
  const savingsStorageKey = `my_ot_actual_savings_${currentYear}_${currentMonth}`;
  const actualSavings = useSyncExternalStore(
    (callback) => {
      if (typeof window === "undefined") return () => {};
      window.addEventListener("my_ot_savings_changed", callback);
      return () => window.removeEventListener("my_ot_savings_changed", callback);
    },
    () => {
      if (typeof window === "undefined") return 0;
      return Number(localStorage.getItem(savingsStorageKey)) || 0;
    },
    () => 0
  );

  const shiftsStorageKey = "my_ot_weekly_shifts";
  const shiftsSnapshot = useSyncExternalStore(
    (callback) => {
      if (typeof window === "undefined") return () => {};
      window.addEventListener("my_ot_shifts_changed", callback);
      return () => window.removeEventListener("my_ot_shifts_changed", callback);
    },
    () => {
      if (typeof window === "undefined") return "{}";
      return localStorage.getItem(shiftsStorageKey) || "{}";
    },
    () => "{}"
  );
  let shifts = {};
  try {
    const parsed = JSON.parse(shiftsSnapshot);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) shifts = parsed;
  } catch {}

  const tickerSnapshot = useSyncExternalStore(
    (callback) => {
      if (typeof window === "undefined") return () => {};
      window.addEventListener(TICKER_EVENT, callback);
      return () => window.removeEventListener(TICKER_EVENT, callback);
    },
    () => {
      if (typeof window === "undefined") return "";
      try { return localStorage.getItem(TICKER_KEY) || ""; } catch { return ""; }
    },
    () => ""
  );

  const [showSavingsAndShift, setShowSavingsAndShift] = useState(false);

  const handleSavingsChange = (val) => {
    localStorage.setItem(savingsStorageKey, String(Number(val) || 0));
    window.dispatchEvent(new Event("my_ot_savings_changed"));
  };

  const toggleShift = (dateStr) => {
    const current = shifts[dateStr] || "Day";
    const nextMap = { Day: "Night", Night: "Off", Off: "Day" };
    const newShifts = { ...shifts, [dateStr]: nextMap[current] };
    localStorage.setItem(shiftsStorageKey, JSON.stringify(newShifts));
    window.dispatchEvent(new Event("my_ot_shifts_changed"));
  };

  useEffect(() => {
    let active = true;

    const updateDate = () => {
      const now = new Date();
      setDate(now.toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      }));
      const bn = getBanglaDate(now);
      setBnDateText(`${toBnDigits(bn.day)} ${BN_MONTHS[bn.monthIndex]}, ${toBnDigits(bn.year)}`);
    };

    updateDate();

    // Load cached offline prayer times immediately so users never see blanks.
    Promise.resolve().then(() => {
      if (!active) return;
      setPrayers(readCachedJson(PRAYER_CACHE_KEY, DEFAULT_PRAYERS_DHAKA));
    });

    // Live Dhaka Hanafi Prayer Times (Aladhan) with cache & fallback.
    const prayerCtrl = new AbortController();
    const prayerTimer = setTimeout(() => prayerCtrl.abort(), 5000);
    fetch("https://api.aladhan.com/v1/timingsByCity?city=Dhaka&country=Bangladesh&method=1&school=1", { signal: prayerCtrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || d?.code !== 200 || !d.data?.timings) return;
        const timings = d.data.timings;
        const formattedP = { isLive: true };
        for (const key of ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"]) {
          const val = timings[key];
          if (val) {
            const [h, m] = val.split(":");
            const hh = parseInt(h, 10);
            const period = hh >= 12 ? "PM" : "AM";
            const displayH = hh % 12 || 12;
            formattedP[key] = `${displayH}:${m.slice(0, 2)} ${period}`;
          }
        }
        setPrayers(formattedP);
        try { localStorage.setItem(PRAYER_CACHE_KEY, JSON.stringify(formattedP)); } catch {}
      })
      .catch(() => {})
      .finally(() => clearTimeout(prayerTimer));

    return () => {
      active = false;
      prayerCtrl.abort();
      clearTimeout(prayerTimer);
    };
  }, []);

  const monthKey = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
  const monthSettings = settingsForMonth(settings, monthKey);
  const { totalHrs, otEarnings, tiffinCount, nightCount, tiffinAmt: tiffinAmount, nightAmt: nightAmount, deductions, grandTotal } =
    calculateMonth(entries, settings, monthKey);

  const [needsBackupReminder, setNeedsBackupReminder] = useState(false);

  // Check if user hasn't backed up JSON in 30+ days (local reminder, zero server).
  useEffect(() => {
    if (entries.length < 3) {
      Promise.resolve().then(() => setNeedsBackupReminder(false));
      return;
    }
    try {
      const last = Number(localStorage.getItem("my_ot_last_backup_at") || 0);
      const due = !last || Date.now() - last > 30 * 86400000;
      Promise.resolve().then(() => setNeedsBackupReminder(due));
    } catch {}
  }, [entries.length]);

  const handleShareSummary = () => {
    const text = `📊 *My Overtime BD — ${date || monthKey}*\n👤 ${settings.name || "User"}${settings.floor ? ` (${settings.floor})` : ""}\n----------------------\n• মোট OT: ${totalHrs.toFixed(1)} ঘণ্টা\n• OT আয়: ৳${Math.round(otEarnings).toLocaleString()}\n• টিফিন (${tiffinCount}): ৳${tiffinAmount} | নাইট (${nightCount}): ৳${nightAmount}${deductions > 0 ? `\n• অগ্রিম/কর্তন: -৳${Math.round(deductions).toLocaleString()}` : ""}\n----------------------\n💰 *মোট নিট প্রাপ্য: ৳${Math.round(grandTotal).toLocaleString()}*`;
    if (navigator.share) {
      navigator.share({ title: "My Overtime Summary", text }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
    }
  };

  const useBn = Boolean(settings.bnDigits);
  const fd = (v) => formatDigits(v, useBn);
  const monthEntries = entries.filter((e) => e.date && e.date.startsWith(monthKey));
  const workDaysCount = new Set(monthEntries.filter((e) => !e.type || e.type === "work").map((e) => e.date)).size;
  const leaveDaysCount = new Set(monthEntries.filter((e) => e.type === "leave").map((e) => e.date)).size;
  const fridayOffCount = new Set(monthEntries.filter((e) => e.type === "friday-off").map((e) => e.date)).size;
  const targetOtHours = Math.max(0, Number(settings.monthlyTargetOt || 0));
  const targetOtPercent = targetOtHours > 0 ? Math.min(100, Math.round((totalHrs / targetOtHours) * 100)) : 0;
  const nextPrayerKey = getNextPrayerKey(prayers, nowDate);

  const today = new Date();
  const currentDateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const hasEntryToday = entries.some((e) => e.date === currentDateStr && (!e.type || e.type === "work" || e.type === "leave" || e.type === "friday-off"));

  const tiffinMinHours = Number.isFinite(Number(settings.tiffinMinHours)) ? Number(settings.tiffinMinHours) : 4;
  const nightMinHours = Number.isFinite(Number(settings.nightMinHours)) ? Number(settings.nightMinHours) : 7;

  const handleQuickAdd = async (hours) => {
    if (hasEntryToday) {
      await showDialog({
        title: t("আগেই যোগ করা হয়েছে", "Already Added"),
        message: t("আপনি আজকের এন্ট্রি অলরেডি যোগ করেছেন!", "You have already added today's entry!"),
        type: "info",
      });
      return;
    }
    const autoBills = getAutoBills(hours, settings);
    const newEntry = {
      id: makeEntryId(currentDateStr),
      date: currentDateStr,
      type: "work",
      ot: hours,
      tiffin: autoBills.tiffin,
      night: autoBills.night,
      friday: 0,
    };
    addEntry(newEntry);

    await showDialog({
      title: t("সফল হয়েছে", "Success"),
      message: t(`${hours} ঘণ্টার ওভারটাইম যোগ করা হয়েছে!`, `Added ${hours}h overtime for today!`),
      type: "success",
    });
  };

  // Consume Quick OT widget launch intents forwarded by MainActivity.java
  const quickAddRef = useRef(handleQuickAdd);
  useEffect(() => {
    quickAddRef.current = handleQuickAdd;
  });
  useEffect(() => {
    if (isLocked) return;
    const consumePending = () => {
      try {
        const raw = localStorage.getItem("my_ot_pending_quick_hours");
        if (!raw) return;
        const hrs = parseInt(raw, 10);
        localStorage.removeItem("my_ot_pending_quick_hours");
        if (hrs >= 1 && hrs <= 12) {
          quickAddRef.current(hrs);
        }
      } catch {}
    };
    const timer = setTimeout(consumePending, 250);
    window.addEventListener("myot-quick-ot", consumePending);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("myot-quick-ot", consumePending);
    };
  }, [isLocked]);

  const diffSalary = getPaydayCountdown(today, settings.payDay || 7);

  // Running line: pay-day and next-holiday countdowns, plus the owner's text from the admin panel.
  let remoteTicker = null;
  try {
    const parsed = JSON.parse(tickerSnapshot);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) remoteTicker = parsed;
  } catch {}
  const countdownText = buildTickerText({ today, payDay: settings.payDay || 7, lang: lang === "en" ? "en" : "bn", bnDigits: useBn, remote: remoteTicker });
  // Longer lines get more time so the reading speed stays the same.
  const tickerSeconds = Math.max(12, Math.round(countdownText.replace(/<\/?b>/g, "").length * 0.17));

  const targetSavings = Math.round(grandTotal * ((settings.savingsGoal || 10) / 100));
  const savingsPercent = targetSavings > 0 ? Math.min(100, Math.round((actualSavings / targetSavings) * 100)) : 0;

  const getCurrentWeekDates = () => {
    const dayOfWeek = today.getDay();
    const offset = (dayOfWeek + 1) % 7;
    const sat = new Date(today);
    sat.setDate(today.getDate() - offset);

    const dayNames = ["শনি", "রবি", "সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র"];
    const engDayNames = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sat);
      d.setDate(sat.getDate() + i);
      weekDays.push({
        name: lang === "en" ? engDayNames[i] : dayNames[i],
        dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
        displayDate: d.getDate(),
      });
    }
    return weekDays;
  };

  const weekDays = getCurrentWeekDates();

  return (
    <section className="view active animate-fade-in" style={{ paddingBottom: "100px" }}>
      <header className="glass-header" style={{ margin: "-20px -20px 18px -20px", padding: "0 12px", gap: "8px", width: "calc(100% + 40px)" }}>
        <div className="logo" style={{ fontSize: "clamp(0.88rem, 4vw, 1.08rem)", letterSpacing: "0.4px", gap: "6px", flexShrink: 1, minWidth: 0 }}>
          <i className="ri-timer-flash-line" style={{ color: "var(--primary)", fontSize: "1.2rem", flexShrink: 0 }}></i>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>My Overtime</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
          <button
            type="button"
            onClick={toggleLang}
            aria-label="Toggle language"
            title={t("Switch to English", "বাংলায় দেখুন")}
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.18)",
              color: "#fff",
              height: "30px",
              padding: "0 8px",
              borderRadius: "8px",
              fontSize: "0.68rem",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {lang === "en" ? "বাং" : "EN"}
          </button>
          <div className="user-greeting" style={{
            fontSize: "0.72rem", opacity: 0.92, maxWidth: "88px",
            padding: "4px 8px", borderRadius: "9px", background: "rgba(16, 185, 129, 0.08)",
            border: "1px solid rgba(16, 185, 129, 0.3)", color: "#a7f3d0",
            whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
          }}>
            {settings.name || "User"}
          </div>
          <button
            onClick={() => setShareModal(true)}
            aria-label={t("অ্যাপ শেয়ার করুন", "Share App")}
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(212,175,55,0.38)",
              color: "#f3cf7a", width: "32px", height: "32px", borderRadius: "50%",
              display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
              transition: "0.25s",
            }}
            className="share-btn-hover"
          >
            <i className="ri-qr-code-line" style={{ fontSize: "1rem" }}></i>
          </button>
        </div>
      </header>

      {/* Dynamic Eid-ul-Azha Greeting Banner (2026 & 2027) */}
      {isEidAzhaSeason(today) && (
        <div className="glass-card" style={{
          background: "linear-gradient(135deg, #0f0926 0%, #21124f 50%, #0d0822 100%)",
          border: "2px solid #ffd700",
          borderRadius: "16px",
          padding: "20px",
          marginBottom: "15px",
          position: "relative",
          overflow: "hidden",
          textAlign: "center",
          boxShadow: "0 0 25px rgba(255, 215, 0, 0.2)",
        }}>
          <div style={{ position: "absolute", top: "10px", right: "20px", opacity: 0.85 }} className="crescent-glow">
            <span style={{ fontSize: "1.8rem", color: "#ffd700", textShadow: "0 0 10px #ffd700" }}>🌙</span>
            <span style={{ fontSize: "0.65rem", color: "#fff", position: "absolute", top: "5px", left: "-5px" }} className="star-blink">⭐</span>
          </div>
          <h3 style={{ color: "#ffd700", fontSize: "1.3rem", fontWeight: "800", marginBottom: "5px" }}>
            {t("ঈদ মোবারক!", "Eid Mubarak!")}
          </h3>
          <p style={{ fontSize: "0.85rem", color: "#fff", lineHeight: "1.5" }}>
            {t("পবিত্র ঈদ-উল-আযহা আপনার জীবনে বয়ে আনুক আনন্দ ও সমৃদ্ধি।", "May Eid-ul-Azha bring joy and prosperity to you and your family.")}
          </p>
          <div style={{ fontSize: "0.75rem", color: "#ccc", marginTop: "8px" }}>
            {t("সব দিনের ওভারটাইম একই OT হারে হিসাব হয় — ছুটির দিনেও আলাদা গুণিতক নেই।", "Overtime is paid at the same OT rate every day — no extra holiday multiplier.")}
          </div>
        </div>
      )}

      {/* Smooth CSS Countdown Ticker (replaces deprecated <marquee>) */}
      <div className="countdown-ticker" style={{
        background: "linear-gradient(90deg, rgba(0,243,255,0.1), rgba(189,0,255,0.1))",
        padding: "10px 14px", borderRadius: "12px", marginBottom: "15px",
        border: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", gap: "10px",
        overflow: "hidden",
      }}>
        <i className="ri-notification-3-line" style={{ color: "#ffd500", flexShrink: 0 }}></i>
        <div className="ticker-viewport">
          <div className="ticker-track" style={{ animationDuration: `${tickerSeconds}s` }}>
            <span style={{ paddingRight: "48px" }}>{renderInlineBold(countdownText)}</span>
            <span aria-hidden="true" style={{ paddingRight: "48px" }}>{renderInlineBold(countdownText)}</span>
          </div>
        </div>
      </div>

      {/* Premium Brushed-Metal Salary Card — Balance Directly Visible (optional privacy eye toggle) */}
      <div className="premium-wallet-card">
        <div className="pwc-texture" aria-hidden="true"></div>
        <div className="pwc-sheen" aria-hidden="true"></div>
        <div className="pwc-orb-emerald" aria-hidden="true"></div>
        <div className="pwc-orb-gold" aria-hidden="true"></div>

        {/* Top Row: EMV Chip + Brand Wordmark + Contactless + Date */}
        <div className="pwc-top">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span className="pwc-chip" aria-hidden="true"></span>
            <div style={{ textAlign: "left", lineHeight: 1.18 }}>
              <div className="pwc-brand-title">MY OVERTIME</div>
              <div className="pwc-edition-pill">
                {settings.salaryStructure === "gazette-2023" ? "GAZETTE 2023" : "RMG 2026 FINAL"}
              </div>
            </div>
          </div>
          <div style={{ textAlign: "right", lineHeight: 1.28 }}>
            <div className="pwc-date-en">{date || "Loading..."}</div>
            {bnDateText && (
              <div className="pwc-date-bn">{bnDateText}</div>
            )}
          </div>
        </div>

        {/* Center Hero: Direct Visible Net Take-Home Balance + Live Breakdown */}
        <div className="pwc-balance-block">
          <div className="pwc-eyebrow-row">
            <span className="pwc-eyebrow">
              {t("মোট নিট প্রাপ্য", "NET TAKE-HOME")}
            </span>
            <button
              type="button"
              onClick={handleToggleBalance}
              aria-label={showBalance ? t("ব্যালেন্স লুকান", "Hide balance") : t("ব্যালেন্স দেখুন", "Show balance")}
              title={showBalance ? t("ব্যালেন্স লুকান", "Hide balance") : t("ব্যালেন্স দেখুন", "Show balance")}
              className="pwc-eye-btn"
            >
              <i className={showBalance ? "ri-eye-line" : "ri-eye-off-line"}></i>
            </button>
          </div>

          <div className="pwc-amount-row">
            <span className="pwc-currency">৳</span>
            <span className={`pwc-amount ${showBalance ? "" : "is-hidden"}`}>
              {showBalance ? fd(Math.round(grandTotal).toLocaleString("en-US")) : "••,•••"}
            </span>
          </div>

          <div className="pwc-breakdown">
            <span>{t("গ্রস", "Gross")} ৳{showBalance ? fd(Number(monthSettings.gross || 0).toLocaleString("en-US")) : "••••"}</span>
            <span className="pwc-dot">•</span>
            <span>OT ৳{showBalance ? fd(Math.round(otEarnings).toLocaleString("en-US")) : "•••"}</span>
            <span className="pwc-dot">•</span>
            <span>{t("বিল", "Bills")} ৳{showBalance ? fd((tiffinAmount + nightAmount).toLocaleString("en-US")) : "•••"}</span>
            {deductions > 0 && (
              <>
                <span className="pwc-dot">•</span>
                <span style={{ color: "#fda4af" }}>
                  −৳{showBalance ? fd(Math.round(deductions).toLocaleString("en-US")) : "•••"}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Cardholder Meta Line */}
        <div className="pwc-holder-row">
          <div style={{ minWidth: 0 }}>
            <div className="pwc-holder-label">{t("কর্মীর নাম", "CARD HOLDER")}</div>
            <div className="pwc-holder-name">{settings.name || "User"}</div>
            {settings.floor && (
              <div className="pwc-holder-floor">
                <i className="ri-building-2-line"></i> {settings.floor}
              </div>
            )}
          </div>
          <div className="pwc-status-badge">
            <i className="ri-shield-check-line"></i>
            <span>{t("অফলাইন", "PRIVATE")}</span>
          </div>
        </div>

        {/* Bottom Glass Strip: Always-Visible Metrics */}
        <div className="pwc-footer" style={{ gridTemplateColumns: deductions > 0 ? "repeat(4, 1fr)" : "repeat(3, 1fr)" }}>
          <div>
            <small>{t("মোট OT", "Total OT")}</small>
            <b>{fd(totalHrs.toFixed(1))}h</b>
          </div>
          <div>
            <small>{t("টিফিন+নাইট", "Bills")}</small>
            <b style={{ color: "#f3cf7a" }}>৳{fd(tiffinAmount + nightAmount)}</b>
          </div>
          {deductions > 0 && (
            <div>
              <small>{t("অগ্রিম/কর্তন", "Deduction")}</small>
              <b style={{ color: "#fda4af" }}>−৳{fd(Math.round(deductions))}</b>
            </div>
          )}
          <div>
            <small>{t("বেতনের বাকি", "Payday")}</small>
            <b>{diffSalary === 0 ? t("আজ", "Today") : `${fd(diffSalary)}${t(" দিন", "d")}`}</b>
          </div>
        </div>
      </div>

      {/* Quick Access Grid: 1-7 Hours */}
      {!hasEntryToday && (
        <div className="glass-card animate-slide-up" style={{
          background: "linear-gradient(135deg, rgba(0,243,255,0.05), rgba(0,0,0,0.6))",
          border: "1px solid rgba(255,255,255,0.08)", padding: "15px", marginBottom: "15px",
        }}>
          <div style={{ fontSize: "0.85rem", color: "var(--primary)", fontWeight: "bold", marginBottom: "12px", textAlign: "center" }}>
            <i className="ri-flashlight-line"></i> {t("দ্রুত আজকের ওভারটাইম যোগ করুন (০১ - ০৭ ঘণ্টা)", "Quick Add Today's OT (01 - 07h)")}
          </div>
          <div className="quick-add-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px" }}>
            {[1, 2, 3, 4, 5, 6, 7].map((h) => (
              <button
                key={h}
                onClick={() => handleQuickAdd(h)}
                className="btn-quick"
                style={{
                  background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)",
                  padding: "8px 4px", borderRadius: "8px", color: "#fff", fontWeight: "bold",
                  fontSize: "0.85rem", transition: "0.3s",
                }}
              >
                +{h}h
              </button>
            ))}
            <button
              onClick={() => setActiveTab("add")}
              style={{
                background: "rgba(189,0,255,0.1)", border: "1px solid rgba(189,0,255,0.3)",
                padding: "8px 4px", borderRadius: "8px", color: "var(--secondary)", fontWeight: "bold",
                fontSize: "0.8rem", cursor: "pointer",
              }}
            >
              {t("আরও", "More")}
            </button>
          </div>
          <div style={{ fontSize: "0.68rem", color: "#999", marginTop: "8px", textAlign: "center" }}>
            {t(`অটো: ≥${tiffinMinHours}h টিফিন • ≥${nightMinHours}h নাইট`, `Auto: ≥${tiffinMinHours}h Tiffin • ≥${nightMinHours}h Night`)}
          </div>
        </div>
      )}

      {/* Primary Summary Cards — Always Visible */}
      <div className="stats-grid">
        <div className="stat-card glass-card primary" style={{ background: "rgba(0,243,255,0.05)", border: "1px solid rgba(0,243,255,0.2)" }}>
          <div className="label" style={{ letterSpacing: "0.6px" }}>{t("বেতন + বোনাস + OT", "Salary + Bonus + OT")}</div>
          <div className="value" style={{ color: "#fff", fontVariantNumeric: "tabular-nums" }}>৳{fd(Math.round(grandTotal).toLocaleString("en-US"))}</div>
          <div style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.65)", marginTop: "4px", lineHeight: 1.35 }}>
            {t("মূল/গ্রস", "Gross")} ৳{fd(Number(monthSettings.gross || 0))}
            {Number(monthSettings.bonus || 0) > 0 ? ` + ${t("হাজিরা বোনাস", "Att. Bonus")} ৳${fd(Number(monthSettings.bonus))}` : ""}
            {otEarnings > 0 ? ` + OT ৳${fd(Math.round(otEarnings))}` : ""}
            {deductions > 0 ? ` − ${t("কর্তন", "Ded.")} ৳${fd(Math.round(deductions))}` : ""}
          </div>
        </div>
        <div className="stat-card glass-card secondary" style={{ background: "rgba(189,0,255,0.05)", border: "1px solid rgba(189,0,255,0.2)" }}>
          <div className="label" style={{ letterSpacing: "1px" }}>{t("মোট OT ঘণ্টা", "OT HOURS")}</div>
          <div className="value" style={{ color: "#fff" }}>{fd(totalHrs.toFixed(1))}h</div>
          <div style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.65)", marginTop: "4px" }}>
            {t("রেট:", "Rate:")} ৳{fd(Number(monthSettings.hourlyRate || 0).toFixed(2))}/h
          </div>
        </div>
      </div>

      {/* Quick One-Tap WhatsApp/Messenger Summary + 30-Day Backup Reminder */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "14px", flexWrap: "wrap" }}>
        <button
          type="button"
          onClick={handleShareSummary}
          style={{
            flex: 1, minWidth: "150px",
            background: "rgba(37,211,102,0.12)", border: "1px solid rgba(37,211,102,0.45)",
            color: "#4ade80", padding: "9px 12px", borderRadius: "10px",
            fontWeight: 700, fontSize: "0.78rem", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
          }}
        >
          <i className="ri-whatsapp-line"></i> {t("সামারি শেয়ার (WhatsApp)", "Share Summary")}
        </button>
        {needsBackupReminder && (
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            style={{
              flex: 1, minWidth: "150px",
              background: "rgba(255,213,0,0.1)", border: "1px solid rgba(255,213,0,0.4)",
              color: "#ffd500", padding: "9px 12px", borderRadius: "10px",
              fontWeight: 700, fontSize: "0.76rem", cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
            }}
          >
            <i className="ri-download-cloud-2-line"></i> {t("ব্যাকআপ নিন (৩০+ দিন)", "Backup Due (30d+)")}
          </button>
        )}
      </div>

      {/* Attendance Days & Optional Target OT Progress */}
      <div className="glass-card" style={{ padding: "12px 14px", marginTop: "12px", background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px", textAlign: "center" }}>
          <div style={{ background: "rgba(0,243,255,0.06)", borderRadius: "10px", padding: "8px 4px", border: "1px solid rgba(0,243,255,0.16)" }}>
            <div style={{ fontSize: "0.66rem", color: "#9eeeff" }}>{t("কাজের দিন", "Work Days")}</div>
            <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "#fff" }}>{fd(workDaysCount)}</div>
          </div>
          <div style={{ background: "rgba(255,213,0,0.06)", borderRadius: "10px", padding: "8px 4px", border: "1px solid rgba(255,213,0,0.16)" }}>
            <div style={{ fontSize: "0.66rem", color: "#ffe57f" }}>{t("ছুটি (Leave)", "Leave")}</div>
            <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "#fff" }}>{fd(leaveDaysCount)}</div>
          </div>
          <div style={{ background: "rgba(189,0,255,0.06)", borderRadius: "10px", padding: "8px 4px", border: "1px solid rgba(189,0,255,0.16)" }}>
            <div style={{ fontSize: "0.66rem", color: "#e5a3ff" }}>{t("শুক্র ছুটি", "Fri Off")}</div>
            <div style={{ fontSize: "1.05rem", fontWeight: 800, color: "#fff" }}>{fd(fridayOffCount)}</div>
          </div>
        </div>
        {targetOtHours > 0 && (
          <div style={{ marginTop: "10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "#ccc", marginBottom: "5px" }}>
              <span><i className="ri-flag-2-line" style={{ color: "var(--primary)" }}></i> {t("মাসিক OT টার্গেট", "Monthly OT Target")}</span>
              <span><b>{fd(totalHrs.toFixed(1))}</b> / {fd(targetOtHours)}h ({fd(targetOtPercent)}%)</span>
            </div>
            <div style={{ width: "100%", height: "8px", background: "rgba(255,255,255,0.08)", borderRadius: "99px", overflow: "hidden" }}>
              <div style={{ width: `${targetOtPercent}%`, height: "100%", background: targetOtPercent >= 100 ? "linear-gradient(90deg, #4ade80, #00f3ff)" : "linear-gradient(90deg, #00f3ff, #bd00ff)", borderRadius: "99px", transition: "width 0.4s ease" }}></div>
            </div>
          </div>
        )}
      </div>

      {/* Savings & Shift Planner Toggle */}
      <div style={{ margin: "15px 0", display: "flex", justifyContent: "center" }}>
        <button
          onClick={() => setShowSavingsAndShift(!showSavingsAndShift)}
          style={{
            width: "100%",
            background: "linear-gradient(135deg, rgba(0, 243, 255, 0.1), rgba(189, 0, 255, 0.1))",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            boxShadow: showSavingsAndShift
              ? "0 0 20px rgba(189, 0, 255, 0.3), inset 0 0 10px rgba(0, 243, 255, 0.2)"
              : "0 0 15px rgba(0, 243, 255, 0.15)",
            color: "#fff",
            padding: "14px 20px",
            borderRadius: "14px",
            cursor: "pointer",
            fontSize: "0.95rem",
            fontWeight: "700",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "10px",
            transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
            backdropFilter: "blur(12px)",
          }}
          className="toggle-savings-btn"
        >
          <i className={showSavingsAndShift ? "ri-eye-off-line" : "ri-eye-line"} style={{
            color: showSavingsAndShift ? "var(--secondary)" : "var(--primary)",
            fontSize: "1.2rem",
          }}></i>
          <span>{showSavingsAndShift ? t("সেভিংস ও শিফট প্ল্যানার হাইড করুন", "Hide Savings & Shift Planner") : t("সেভিংস ও শিফট প্ল্যানার দেখুন", "Show Savings & Shift Planner")}</span>
          <i className={showSavingsAndShift ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} style={{ opacity: 0.7 }}></i>
        </button>
      </div>

      {showSavingsAndShift && (
        <>
          <div className="glass-card mt-3" style={{ marginTop: "15px" }}>
            <div className="card-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span><i className="ri-hand-heart-line"></i> {t("সেভিংস ট্র্যাকার", "Savings Goal Tracker")}</span>
              <span style={{ fontSize: "0.8rem", color: "var(--primary)", fontWeight: "bold" }}>{t("লক্ষ্য:", "Goal:")} {settings.savingsGoal || 10}%</span>
            </div>
            <div style={{ padding: "5px 0" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", marginBottom: "8px" }}>
                <span>{t("টার্গেট:", "Target:")} <b>৳{targetSavings}</b></span>
                <span>{t("বর্তমান:", "Saved:")} <b>৳{actualSavings}</b></span>
              </div>
              <div style={{ width: "100%", height: "12px", background: "rgba(255,255,255,0.05)", borderRadius: "6px", overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)", marginBottom: "15px" }}>
                <div style={{ width: `${savingsPercent}%`, height: "100%", background: "linear-gradient(90deg, #00f3ff, #bd00ff)", borderRadius: "6px", transition: "width 0.4s ease" }}></div>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "0.8rem", color: savingsPercent >= 100 ? "#4ade80" : "#aaa", fontWeight: "600" }}>
                  {savingsPercent >= 100 ? t("🎉 লক্ষ্য অর্জিত হয়েছে!", "🎉 Goal reached!") : t(`${savingsPercent}% অর্জিত হয়েছে`, `${savingsPercent}% achieved`)}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "0.75rem", color: "#ccc" }}>{t("সেভ করেছেন:", "Saved:")}</span>
                  <input
                    type="number"
                    value={actualSavings || ""}
                    onChange={(e) => handleSavingsChange(parseFloat(e.target.value) || 0)}
                    placeholder="0"
                    style={{ width: "80px", padding: "4px 8px", background: "#000", border: "1px solid #333", borderRadius: "5px", color: "#fff", fontSize: "0.8rem", textAlign: "center" }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="glass-card mt-3" style={{ marginTop: "15px" }}>
            <div className="card-title">
              <i className="ri-calendar-todo-line"></i> {t("সাপ্তাহিক শিফট প্ল্যানার", "Weekly Shift Planner")}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "6px", marginTop: "10px" }}>
              {weekDays.map((wd) => {
                const shiftVal = shifts[wd.dateStr] || "Day";
                const shiftStyle = {
                  Day: { bg: "rgba(255, 170, 0, 0.08)", border: "rgba(255, 170, 0, 0.25)", color: "#ffaa00", icon: "☀️", label: "Day" },
                  Night: { bg: "rgba(112, 0, 255, 0.08)", border: "rgba(112, 0, 255, 0.25)", color: "#9d4dff", icon: "🌙", label: "Night" },
                  Off: { bg: "rgba(255, 50, 50, 0.08)", border: "rgba(255, 50, 50, 0.25)", color: "#ff3333", icon: "🚫", label: "Off" },
                }[shiftVal];
                const isToday = wd.dateStr === currentDateStr;
                return (
                  <div
                    key={wd.dateStr}
                    onClick={() => toggleShift(wd.dateStr)}
                    style={{
                      background: shiftStyle.bg,
                      border: `1px solid ${isToday ? "var(--primary)" : shiftStyle.border}`,
                      borderRadius: "8px",
                      padding: "8px 2px",
                      textAlign: "center",
                      cursor: "pointer",
                      boxShadow: isToday ? "0 0 8px rgba(0, 243, 255, 0.3)" : "none",
                    }}
                  >
                    <div style={{ fontSize: "0.7rem", color: isToday ? "var(--primary)" : "#aaa", fontWeight: "bold" }}>{wd.name}</div>
                    <div style={{ fontSize: "0.85rem", fontWeight: "800", color: "#fff", margin: "4px 0" }}>{wd.displayDate}</div>
                    <div style={{ fontSize: "1.1rem" }}>{shiftStyle.icon}</div>
                    <div style={{ fontSize: "0.6rem", color: shiftStyle.color, fontWeight: "bold" }}>{shiftStyle.label}</div>
                  </div>
                );
              })}
            </div>
            <div style={{ fontSize: "0.65rem", color: "#888", marginTop: "8px", textAlign: "center" }}>
              {t("* বক্সে ক্লিক করে শিফট পরিবর্তন করুন (Day → Night → Off)", "* Tap a day to toggle shift (Day → Night → Off)")}
            </div>
          </div>
        </>
      )}

      <div className="glass-card mt-3" style={{ marginTop: "15px" }}>
        <div className="card-title">
          <i className="ri-wallet-3-line"></i> {t("মাসিক বিলসমূহ", "Monthly Bills")}
        </div>
        <div className="bill-stats-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
          <div className="b-stat glass-card-sm" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
            <span style={{ fontSize: "0.8rem", color: "#aaa" }}>
              Tiffin (<span>{fd(tiffinCount)}</span>)
            </span>
            <span style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#ffd500" }}>৳{fd(tiffinAmount)}</span>
          </div>
          <div className="b-stat glass-card-sm" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
            <span style={{ fontSize: "0.8rem", color: "#aaa" }}>
              Night (<span>{fd(nightCount)}</span>)
            </span>
            <span style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#a855f7" }}>৳{fd(nightAmount)}</span>
          </div>
          <div className="b-total glass-card-sm" style={{ gridColumn: "span 2", display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontSize: "0.9rem" }}>{t("মোট অতিরিক্ত", "Total Extra")}</span>
            <span style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#fff" }}>৳{fd(tiffinAmount + nightAmount)}</span>
          </div>
        </div>
      </div>

      <div className="prayer-section glass-card">
        <div className="card-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span><i className="ri-moon-foggy-line"></i> {t("নামাজের সময় (হানাফি)", "Prayer Times (Hanafi)")}</span>
          <span style={{ fontSize: "0.65rem", color: prayers.isLive ? "#4ade80" : "#ffd500" }}>
            ● {prayers.isLive ? "Live" : t("ক্যাশ/ডিফল্ট", "Cached")}
          </span>
        </div>
        <div className="prayer-grid">
          {["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].map((name) => {
            const isNext = name === nextPrayerKey;
            return (
              <div
                key={name}
                className="prayer-item"
                style={isNext ? {
                  border: "1px solid var(--primary)",
                  background: "rgba(0, 243, 255, 0.12)",
                  boxShadow: "0 0 12px rgba(0, 243, 255, 0.25)",
                } : undefined}
              >
                <span style={isNext ? { color: "var(--primary)", fontWeight: 800 } : undefined}>
                  {name}{isNext ? " ●" : ""}
                </span>
                <span>{prayers[name] || "--:--"}</span>
                {isNext && (
                  <small style={{ fontSize: "0.56rem", color: "#9eeeff", marginTop: "2px" }}>
                    {t("পরবর্তী", "Next")}
                  </small>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="game-teaser glass-card" onClick={() => setActiveTab("utilities")}>
        <div className="teaser-content">
          <i className="ri-calendar-event-line"></i>
          <div>
            <h3>{t("তথ্য কেন্দ্র", "Info Center")}</h3>
            <p>{t("বাংলা তারিখ, ছুটি, পে-স্লিপ ও হেল্পলাইন", "Bangla Date, Holidays, Pay Slip & Help")}</p>
          </div>
        </div>
        <button className="btn-sm" onClick={(e) => { e.stopPropagation(); setActiveTab("utilities"); }}>
          {t("দেখুন", "VIEW")}
        </button>
      </div>

      <style jsx>{`
        .premium-wallet-card {
          position: relative;
          border-radius: 22px;
          padding: 20px 18px 14px;
          margin-bottom: 18px;
          overflow: hidden;
          background:
            radial-gradient(circle at 86% 18%, rgba(212, 175, 55, 0.16), transparent 46%),
            radial-gradient(circle at 12% 92%, rgba(16, 185, 129, 0.18), transparent 52%),
            linear-gradient(148deg, #071915 0%, #0b2620 45%, #071319 100%);
          border: 1px solid rgba(212, 175, 55, 0.42);
          box-shadow:
            0 20px 46px rgba(0, 0, 0, 0.68),
            inset 0 1px 0 rgba(255, 255, 255, 0.18),
            inset 0 -1px 0 rgba(212, 175, 55, 0.16);
        }
        .pwc-texture {
          position: absolute;
          inset: 0;
          background-image: repeating-linear-gradient(
            125deg,
            rgba(255, 255, 255, 0.018) 0px,
            rgba(255, 255, 255, 0.018) 1px,
            transparent 1px,
            transparent 6px
          );
          pointer-events: none;
        }
        .pwc-sheen {
          position: absolute;
          top: -30%;
          left: -20%;
          width: 70%;
          height: 160%;
          background: linear-gradient(110deg, transparent 20%, rgba(255, 255, 255, 0.045) 50%, transparent 80%);
          transform: rotate(12deg);
          pointer-events: none;
        }
        .pwc-orb-emerald {
          position: absolute;
          bottom: -55px;
          left: -40px;
          width: 170px;
          height: 170px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(16, 185, 129, 0.22), transparent 68%);
          pointer-events: none;
        }
        .pwc-orb-gold {
          position: absolute;
          top: -50px;
          right: -45px;
          width: 165px;
          height: 165px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(212, 175, 55, 0.16), transparent 70%);
          pointer-events: none;
        }
        .pwc-top {
          position: relative;
          z-index: 2;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }
        .pwc-chip {
          width: 36px;
          height: 26px;
          border-radius: 6px;
          background: linear-gradient(135deg, #f6e29c 0%, #c99a32 48%, #f1d47a 100%);
          box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.34), 0 3px 8px rgba(0, 0, 0, 0.4);
          position: relative;
          flex-shrink: 0;
        }
        .pwc-chip::before {
          content: "";
          position: absolute;
          left: 0;
          right: 0;
          top: 50%;
          height: 1px;
          background: rgba(0, 0, 0, 0.28);
        }
        .pwc-chip::after {
          content: "";
          position: absolute;
          inset: 5px 9px;
          border: 1px solid rgba(0, 0, 0, 0.32);
          border-radius: 2px;
        }
        .pwc-brand-title {
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 1.8px;
          color: rgba(255, 255, 255, 0.94);
        }
        .pwc-edition-pill {
          display: inline-block;
          margin-top: 2px;
          font-size: 0.54rem;
          letter-spacing: 0.9px;
          color: #f3cf7a;
          font-weight: 700;
          padding: 1px 6px;
          border-radius: 99px;
          background: rgba(212, 175, 55, 0.14);
          border: 1px solid rgba(212, 175, 55, 0.3);
        }
        .pwc-date-en {
          font-size: 0.64rem;
          color: rgba(255, 255, 255, 0.82);
          font-weight: 600;
        }
        .pwc-date-bn {
          font-size: 0.62rem;
          color: #f3cf7a;
          font-weight: 700;
        }
        .pwc-balance-block {
          position: relative;
          z-index: 2;
          margin: 18px 0 14px;
          padding: 12px 14px;
          border-radius: 14px;
          background: rgba(0, 0, 0, 0.24);
          border: 1px solid rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(8px);
        }
        .pwc-eyebrow-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .pwc-eyebrow {
          font-size: 0.7rem;
          letter-spacing: 0.8px;
          color: rgba(209, 250, 229, 0.88);
          font-weight: 700;
          text-transform: uppercase;
        }
        .pwc-eye-btn {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.18);
          background: rgba(255, 255, 255, 0.06);
          color: rgba(255, 255, 255, 0.82);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 0.96rem;
          cursor: pointer;
          transition: background 0.2s ease, border-color 0.2s ease;
        }
        .pwc-eye-btn:hover {
          background: rgba(212, 175, 55, 0.18);
          border-color: rgba(212, 175, 55, 0.55);
          color: #f3cf7a;
        }
        .pwc-amount-row {
          display: flex;
          align-items: baseline;
          gap: 6px;
          margin: 4px 0 6px;
        }
        .pwc-currency {
          font-size: 1.4rem;
          font-weight: 800;
          color: #f3cf7a;
        }
        .pwc-amount {
          font-size: clamp(1.85rem, 8vw, 2.35rem);
          font-weight: 800;
          color: #ffffff;
          letter-spacing: -0.02em;
          font-variant-numeric: tabular-nums;
          line-height: 1.1;
          text-shadow: 0 2px 12px rgba(0, 0, 0, 0.38);
        }
        .pwc-amount.is-hidden {
          letter-spacing: 3px;
          color: rgba(255, 255, 255, 0.72);
        }
        .pwc-breakdown {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
          font-size: 0.67rem;
          color: rgba(226, 232, 240, 0.78);
          font-variant-numeric: tabular-nums;
        }
        .pwc-dot {
          opacity: 0.4;
        }
        .pwc-holder-row {
          position: relative;
          z-index: 2;
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 12px;
        }
        .pwc-holder-label {
          font-size: 0.64rem;
          letter-spacing: 0.6px;
          color: rgba(255, 255, 255, 0.62);
          text-transform: uppercase;
        }
        .pwc-holder-name {
          font-size: 1.04rem;
          font-weight: 800;
          letter-spacing: 0.3px;
          color: #ffffff;
          word-break: break-word;
          margin-top: 1px;
        }
        .pwc-holder-floor {
          font-size: 0.65rem;
          color: #a7f3d0;
          margin-top: 1px;
          font-weight: 600;
        }
        .pwc-status-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 4px 8px;
          border-radius: 99px;
          background: rgba(16, 185, 129, 0.14);
          border: 1px solid rgba(16, 185, 129, 0.34);
          color: #6ee7b7;
          font-size: 0.6rem;
          font-weight: 700;
          letter-spacing: 0.4px;
          flex-shrink: 0;
        }
        .pwc-footer {
          position: relative;
          z-index: 2;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
          padding-top: 10px;
          border-top: 1px solid rgba(255, 255, 255, 0.11);
          text-align: center;
        }
        .pwc-footer small {
          display: block;
          font-size: 0.66rem;
          color: rgba(255, 255, 255, 0.66);
          margin-bottom: 2px;
        }
        .pwc-footer b {
          font-size: 0.86rem;
          font-weight: 800;
          color: #fff;
          font-variant-numeric: tabular-nums;
        }
        .ticker-viewport {
          flex: 1;
          overflow: hidden;
          white-space: nowrap;
        }
        .ticker-track {
          display: inline-flex;
          /* Full width of both copies. globals.css caps every element at max-width: 100%, which made
             the track only as wide as the screen: the line restarted after half a screen and the
             two copies were drawn over each other. */
          width: max-content;
          max-width: none;
          font-size: 0.85rem;
          color: #eee;
          font-weight: 500;
          animation: tickerScroll 18s linear infinite;
        }
        .ticker-track span {
          flex: none;
          max-width: none;
          white-space: nowrap;
        }
        .countdown-ticker:hover .ticker-track {
          animation-play-state: paused;
        }
        @keyframes tickerScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .ticker-track {
            animation: none;
            width: auto;
            max-width: 100%;
            white-space: normal;
          }
          .ticker-track span {
            flex: 1 1 auto;
            max-width: 100%;
            white-space: normal;
          }
          .ticker-track span:last-child { display: none; }
        }
        .crescent-glow {
          animation: floatMoon 4s ease-in-out infinite alternate;
        }
        .star-blink {
          animation: blinkStar 1.5s infinite alternate;
        }
        @keyframes floatMoon {
          0% { transform: translateY(0) rotate(0deg); }
          100% { transform: translateY(-5px) rotate(10deg); }
        }
        @keyframes blinkStar {
          0% { opacity: 0.2; transform: scale(0.8); }
          100% { opacity: 1; transform: scale(1.2); }
        }
        .btn-quick { cursor: pointer; }
        .btn-quick:hover {
          background: var(--primary) !important;
          color: #000 !important;
          transform: scale(1.05);
        }
        .share-btn-hover:hover {
          transform: rotate(15deg) scale(1.1);
          box-shadow: 0 0 20px var(--primary);
        }
        @keyframes pulse-glow {
          0% { opacity: 0.5; box-shadow: 0 0 5px #ff4b4b; }
          100% { opacity: 1; box-shadow: 0 0 15px #ff4b4b; }
        }
        .toggle-savings-btn:hover {
          background: linear-gradient(135deg, rgba(0, 243, 255, 0.25), rgba(189, 0, 255, 0.25)) !important;
          border-color: rgba(0, 243, 255, 0.5) !important;
          transform: translateY(-2px);
        }
      `}</style>
    </section>
  );
}
