"use client";

import { useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { useAppContext } from "../AppContext";

const BackupExport = registerPlugin("BackupExport");
import {
  RMG_2023_GRADES,
  RMG_2026_GRADES,
  RMG_2026_STAFF_GRADES,
  calculateAnnualIncrement,
  calculateGazette2023,
  calculateRmg2026,
  checkCondition4,
} from "../lib/salary-calculator.mjs";
import { hashPin, num, pickPay, withNewSalary } from "../lib/pay.mjs";
import { PIN_STORAGE_KEY } from "./AppLockScreen";
import { APP_VERSION, STATS_OFF_KEY } from "../lib/remote.mjs";

export default function Settings() {
  const context = useAppContext();
  if (!context.isLoaded) return null;
  return <SettingsForm key={JSON.stringify(context.settings)} context={context} />;
}

function getCurrentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function SettingsForm({ context }) {
  const { settings, setSettings, entries, importBackupData, clearData, showDialog, storagePersisted, t } = context;

  const [formData, setFormData] = useState({
    name: settings.name || "",
    floor: settings.floor || "",
    gross: settings.gross || 0,
    bonus: settings.bonus || 0,
    salaryStructure: settings.salaryStructure || "rmg-2026",
    effectiveFrom: getCurrentMonthKey(),
    tiffinRate: settings.tiffinRate ?? 30,
    nightRate: settings.nightRate ?? 50,
    tiffinMinHours: settings.tiffinMinHours ?? 4,
    nightMinHours: settings.nightMinHours ?? 7,
    payDay: settings.payDay ?? 7,
    savingsGoal: settings.savingsGoal || 10,
    holidayMultiplier: 1,
    monthlyTargetOt: settings.monthlyTargetOt ?? 0,
    bnDigits: Boolean(settings.bnDigits),
    reminderEnabled: Boolean(settings.reminderEnabled),
    reminderTime: settings.reminderTime || "21:00",
    lang: settings.lang === "en" ? "en" : "bn",
  });

  // Condition #4 (+৳2,000) & 5% Increment tools
  const [prev2023Gross, setPrev2023Gross] = useState(12500);
  const [gradeFloorGross, setGradeFloorGross] = useState(17000);
  const [incrementPct, setIncrementPct] = useState(5);
  const [incrementYears, setIncrementYears] = useState(3);
  const [newPin, setNewPin] = useState("");
  const [statsOff, setStatsOff] = useState(() => typeof window !== "undefined" && localStorage.getItem(STATS_OFF_KEY) === "1");
  const [pinEnabled, setPinEnabled] = useState(() =>
    typeof window !== "undefined" ? Boolean(localStorage.getItem(PIN_STORAGE_KEY)) : false
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleExportBackup = async () => {
    const payload = { app: "My Overtime", version: 2, exportedAt: new Date().toISOString(), settings, entries };
    const json = JSON.stringify(payload, null, 2);
    const today = new Date();
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const fileName = `my-overtime-backup-${localDate}.json`;

    try {
      if (Capacitor.isNativePlatform()) {
        // Use Android's Storage Access Framework so the user chooses a real save location.
        const saved = await BackupExport.saveJson({ content: json, fileName });
        if (saved?.cancelled) return;
      } else {
        const blob = new Blob([json], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        link.remove();
        // Delay revocation to let mobile browsers begin the download.
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }

      try { localStorage.setItem("my_ot_last_backup_at", String(Date.now())); } catch {}
      await showDialog({
        title: t("ব্যাকআপ প্রস্তুত", "Backup ready"),
        message: Capacitor.isNativePlatform()
          ? t("নির্বাচিত ফোল্ডারে JSON ব্যাকআপ সেভ হয়েছে।", "JSON backup was saved in the folder you selected.")
          : t("JSON ব্যাকআপ ডাউনলোড শুরু হয়েছে। Downloads ফোল্ডারে দেখুন।", "JSON backup download started. Check your Downloads folder."),
        type: "success",
      });
    } catch (error) {
      await showDialog({
        title: t("ব্যাকআপ সেভ হয়নি", "Backup not saved"),
        message: `${t("আবার চেষ্টা করুন।", "Please try again.")}${error?.message ? ` (${error.message})` : ""}`,
        type: "danger",
      });
    }
  };

  const handleImportBackup = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const confirmed = await showDialog({
        title: t("ব্যাকআপ রিস্টোর", "Restore Backup"),
        message: t(
          "বর্তমান অ্যাপের ডেটা ব্যাকআপের ডেটা দিয়ে প্রতিস্থাপন হবে। আগে ব্যাকআপ ডাউনলোড করে রেখেছেন তো?",
          "Current local data will be replaced by this backup file. Export your current backup first if needed."
        ),
        type: "danger",
      });
      if (confirmed) {
        const result = importBackupData(parsed);
        await showDialog({ title: result.success ? t("সফল", "Restored") : t("ব্যর্থ", "Failed"), message: result.message, type: result.success ? "success" : "danger" });
      }
    } catch {
      await showDialog({ title: t("ভুল ফাইল", "Invalid backup"), message: t("JSON ব্যাকআপ ফাইলটি পড়া যায়নি।", "Could not read JSON backup file."), type: "danger" });
    } finally {
      event.target.value = "";
    }
  };

  const isNew = formData.salaryStructure === "rmg-2026";
  const salaryChanged =
    num(formData.gross) !== num(settings.gross) ||
    num(formData.bonus) !== num(settings.bonus) ||
    formData.salaryStructure !== settings.salaryStructure;

  const result = isNew ? calculateRmg2026(formData.gross) : calculateGazette2023(formData.gross);
  const cond4 = checkCondition4({ prev2023Gross, gradeFloorGross });
  const incPlan = calculateAnnualIncrement({
    gross: num(formData.gross) || 17000,
    pct: num(incrementPct, 5),
    years: num(incrementYears, 3),
    mode: formData.salaryStructure,
    consolidated: Boolean(result.consolidated),
  });

  const salaryHistory = Array.isArray(settings.salaryHistory) ? [...settings.salaryHistory].sort((a, b) => a.from.localeCompare(b.from)) : [];

  const handleSave = async () => {
    if (salaryChanged && !/^\d{4}-\d{2}$/.test(formData.effectiveFrom)) {
      await showDialog({ title: t("প্রয়োজন", "Required"), message: t("নতুন বেতন কোন মাস থেকে কার্যকর তা দিন।", "Please choose the effective month for this salary change."), type: "info" });
      return;
    }
    setSettings((prev) => {
      const next = {
        ...prev,
        name: formData.name,
        floor: formData.floor,
        tiffinRate: num(formData.tiffinRate, 30),
        nightRate: num(formData.nightRate, 50),
        tiffinMinHours: Math.max(0, num(formData.tiffinMinHours, 4)),
        nightMinHours: Math.max(0, num(formData.nightMinHours, 7)),
        payDay: Math.max(1, Math.min(28, Math.floor(num(formData.payDay, 7)) || 7)),
        savingsGoal: num(formData.savingsGoal, 10),
        holidayMultiplier: 1,
        monthlyTargetOt: Math.max(0, num(formData.monthlyTargetOt, 0)),
        bnDigits: Boolean(formData.bnDigits),
        reminderEnabled: Boolean(formData.reminderEnabled),
        reminderTime: /^\d{2}:\d{2}$/.test(formData.reminderTime) ? formData.reminderTime : "21:00",
        lang: formData.lang === "en" ? "en" : "bn",
      };
      if (!salaryChanged) return next;
      const pay = {
        ...pickPay(prev),
        salaryStructure: formData.salaryStructure,
        gross: num(formData.gross),
        bonus: num(formData.bonus),
        basic: result.basic,
        house: result.house,
        medical: result.medical,
        transport: result.transport,
        food: result.food,
        allowance: result.allowance,
        hourlyRate: result.hourlyRate,
      };
      return withNewSalary(next, pay, formData.effectiveFrom);
    });
    await showDialog({ title: t("সেভ হয়েছে!", "Saved!"), message: t("সেটিংস আপনার ডিভাইসে সংরক্ষিত হয়েছে।", "Settings have been saved on this device."), type: "success" });
  };

  return (
    <section className="view active animate-fade-in pb-24">
      <div className="page-title">{t("সেটিংস", "Settings")}</div>

      <div className="glass-form">
        {/* Language & Local-first Status */}
        <div className="glass-card" style={{ padding: "14px", marginBottom: "16px", background: "rgba(0,243,255,0.04)", border: "1px solid rgba(0,243,255,0.2)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <div>
              <div style={{ color: "var(--primary)", fontWeight: 700, fontSize: "0.85rem" }}>
                <i className="ri-translate-2"></i> {t("ভাষা / Language", "Language")}
              </div>
              <div style={{ fontSize: "0.72rem", color: "#999", marginTop: "3px" }}>
                {storagePersisted === true
                  ? t("লোকাল স্টোরেজ: সুরক্ষিত (Persisted)", "Local storage: Persistent")
                  : t("লোকাল-ফার্স্ট মোড সক্রিয় (JSON ব্যাকআপ রাখুন)", "Local-first mode active (keep JSON backups)")}
              </div>
            </div>
            <select
              aria-label={t("ভাষা নির্বাচন", "Choose language")}
              name="lang"
              value={formData.lang}
              onChange={handleChange}
              style={{ padding: "8px 10px", borderRadius: "8px", fontSize: "0.82rem" }}
            >
              <option value="bn">বাংলা (Bangla)</option>
              <option value="en">English</option>
            </select>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", marginTop: "12px", paddingTop: "10px", borderTop: "1px solid rgba(255,255,255,0.08)" }}>
            <span style={{ fontSize: "0.8rem", color: "#ddd" }}>
              <i className="ri-hashtag"></i> {t("সংখ্যার ধরন (123 / ১২৩)", "Digit Format (123 / ১২৩)")}
            </span>
            <button
              type="button"
              onClick={() => setFormData((p) => ({ ...p, bnDigits: !p.bnDigits }))}
              style={{
                padding: "6px 12px",
                borderRadius: "8px",
                border: `1px solid ${formData.bnDigits ? "var(--primary)" : "rgba(255,255,255,0.2)"}`,
                background: formData.bnDigits ? "rgba(0,243,255,0.16)" : "rgba(255,255,255,0.05)",
                color: formData.bnDigits ? "var(--primary)" : "#fff",
                fontWeight: 700,
                fontSize: "0.78rem",
                cursor: "pointer",
              }}
            >
              {formData.bnDigits ? "১২৩ (বাংলা)" : "123 (EN)"}
            </button>
          </div>
        </div>

        {/* Auto Salary Calculator */}
        <div className="section-label" style={{ marginBottom: "10px", color: "var(--primary)", fontWeight: "bold", textTransform: "uppercase" }}>
          {t("অটো বেতন ক্যালকুলেটর (RMG গেজেট)", "Auto Salary Calculator (RMG Gazette)")}
        </div>

        <div style={{ marginBottom: "15px" }}>
          <label>{t("বেতন কাঠামো", "Salary Structure")}</label>
          <select aria-label={t("বেতন কাঠামো", "Salary Structure")} name="salaryStructure" value={formData.salaryStructure} onChange={handleChange} style={{ width: "100%", padding: "10px", background: "#111", border: "1px solid #333", color: "#fff", borderRadius: "8px" }}>
            <option value="rmg-2026">{t("RMG ২০২৬ গেজেট (চূড়ান্ত · ১ ডিসেম্বর ২০২৬ থেকে কার্যকর)", "RMG 2026 Gazette (Final · effective Dec 1, 2026)")}</option>
            <option value="gazette-2023">{t("Gazette 2023 (পুরাতন)", "Gazette 2023 (Legacy)")}</option>
          </select>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginTop: "10px" }}>
            {(isNew ? RMG_2026_GRADES : RMG_2023_GRADES).map((g) => (
              <button
                type="button"
                key={g.id}
                onClick={() => setFormData((p) => ({ ...p, gross: g.gross }))}
                style={{
                  padding: "10px 8px",
                  borderRadius: "8px",
                  border: `1px solid ${num(formData.gross) === g.gross ? "var(--primary)" : "#444"}`,
                  background: num(formData.gross) === g.gross ? "rgba(0,243,255,0.16)" : "#111",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  gridColumn: g.consolidated || g.apprentice ? "span 2" : "auto",
                }}
              >
                {g.label}: ৳{g.gross.toLocaleString()}
              </button>
            ))}
          </div>
          {isNew && (
            <details style={{ marginTop: "8px" }}>
              <summary style={{ cursor: "pointer", color: "#9eeeff", fontSize: "0.78rem", fontWeight: 700 }}>{t("কর্মচারী (স্টাফ) গ্রেড", "Staff (employee) grades")}</summary>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginTop: "8px" }}>
                {RMG_2026_STAFF_GRADES.map((g) => (
                  <button
                    type="button"
                    key={g.id}
                    onClick={() => setFormData((p) => ({ ...p, gross: g.gross }))}
                    style={{
                      padding: "10px 8px",
                      borderRadius: "8px",
                      border: `1px solid ${num(formData.gross) === g.gross ? "var(--primary)" : "#444"}`,
                      background: num(formData.gross) === g.gross ? "rgba(0,243,255,0.16)" : "#111",
                      color: "#fff",
                      fontWeight: 700,
                      fontSize: "0.78rem",
                      cursor: "pointer",
                    }}
                  >
                    {t(g.label, g.labelEn)}: ৳{g.gross.toLocaleString()}
                  </button>
                ))}
              </div>
            </details>
          )}
          <p style={{ fontSize: "0.73rem", color: "#ffcc80", marginTop: "8px", lineHeight: 1.55 }}>
            {isNew
              ? t("চূড়ান্ত গেজেট (২৯ ডিসেম্বর ২০২৬) অনুযায়ী: মেডিকেল ৳১,০০০ + যাতায়াত ৳৭৩০ + খাদ্য ৳১,৫০০ = ৳৩,২৩০। পে-স্লিপের সাথে মিলিয়ে নিন।", "Final Gazette (Dec 29, 2026): Medical ৳1,000 + Transport ৳730 + Food ৳1,500 = ৳3,230. Cross-check with your payslip.")
              : t("২০২৩ গেজেট: মেডিকেল ৳৭৫০ + যাতায়াত ৳৪৫০ + খাদ্য ৳১,২৫০ = ৳২,৪৫০।", "2023 Gazette: Medical ৳750 + Transport ৳450 + Food ৳1,250 = ৳2,450.")}
          </p>

          {salaryChanged && (
            <div style={{ marginTop: "10px" }}>
              <label>{t("কোন মাস থেকে কার্যকর (ভবিষ্যৎ বা আগের মাসের অন্য রেকর্ড মুছবে না)", "Effective From Month (other months stay safe)")}</label>
              <input aria-label={t("কার্যকর হওয়ার মাস", "Effective month")} type="month" name="effectiveFrom" value={formData.effectiveFrom} onChange={handleChange} style={{ width: "100%", padding: "10px", background: "#111", border: "1px solid #333", color: "#fff", borderRadius: "8px" }} />
            </div>
          )}
        </div>

        <div className="glass-card p-3" style={{ background: "rgba(30, 30, 30, 0.9)", border: "1px solid #444", padding: "15px", borderRadius: "10px", marginBottom: "18px" }}>
          <div className="form-group" style={{ marginBottom: "15px" }}>
            <label><i className="ri-money-dollar-circle-line"></i> {t("মোট গ্রস বেতন (৳)", "Total Gross Salary (৳)")}</label>
            <input aria-label={t("মোট গ্রস বেতন টাকা", "Total gross salary in taka")} type="number" name="gross" value={formData.gross} onChange={handleChange} style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#fff", width: "100%", padding: "10px", background: "#111", border: "1px solid #333", borderRadius: "8px" }} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label><i className="ri-hand-coin-line"></i> {t("হাজিরা বোনাস (৳ — ড্যাশবোর্ডে আলাদা করে দেখানো হবে)", "Attendance Bonus (৳ — labeled on Dashboard)")}</label>
            <input aria-label={t("হাজিরা বোনাস টাকা", "Attendance bonus in taka")} type="number" name="bonus" value={formData.bonus} onChange={handleChange} style={{ padding: "10px", width: "100%", background: "#111", border: "1px solid #333", borderRadius: "8px", color: "#fff" }} />
          </div>
        </div>

        {/* Full Breakdown (always separated allowances for RMG 2026!) */}
        <div className="section-label" style={{ marginBottom: "10px", color: "var(--primary)", fontWeight: "bold" }}>
          {t("পূর্ণ বেতন ব্রেকডাউন", "Full Breakdown")}
        </div>
        <div className="breakdown-grid" style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "10px", marginBottom: "16px" }}>
          <div className="b-item glass-card-sm" style={{ padding: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", display: "flex", flexDirection: "column", gap: "3px" }}>
            <span style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.6)", textTransform: "uppercase", fontWeight: "600" }}>{result.consolidated ? t("একত্রিত বেতন", "Consolidated") : "Basic Salary"}</span>
            <span style={{ fontWeight: "800", color: "#fff", fontSize: "1.1rem" }}>৳{result.basic.toLocaleString()}</span>
          </div>
          <div className="b-item glass-card-sm" style={{ padding: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", display: "flex", flexDirection: "column", gap: "3px" }}>
            <span style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.6)", textTransform: "uppercase", fontWeight: "600" }}>House Rent (50%)</span>
            <span style={{ fontWeight: "800", color: "#fff", fontSize: "1.1rem" }}>৳{result.house.toLocaleString()}</span>
          </div>
          {!result.consolidated && (
            <>
              <div className="b-item glass-card-sm" style={{ padding: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.6)", textTransform: "uppercase", fontWeight: "600" }}>{t("মেডিকেল (Medical)", "Medical")}</span>
                <span style={{ fontWeight: "800", color: "#fff", fontSize: "1.1rem" }}>৳{result.medical.toLocaleString()}</span>
              </div>
              <div className="b-item glass-card-sm" style={{ padding: "12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "12px", display: "flex", flexDirection: "column", gap: "3px" }}>
                <span style={{ fontSize: "0.65rem", color: "rgba(255,255,255,0.6)", textTransform: "uppercase", fontWeight: "600" }}>{t("যাতায়াত (Transport)", "Transport")}</span>
                <span style={{ fontWeight: "800", color: "#fff", fontSize: "1.1rem" }}>৳{result.transport.toLocaleString()}</span>
              </div>
              <div className="b-item glass-card-sm" style={{ padding: "12px", background: "rgba(0,150,255,0.1)", border: "1px solid rgba(0,150,255,0.3)", borderRadius: "12px", gridColumn: "span 2", display: "flex", flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "0.75rem", color: "#4a9eff", fontWeight: "700" }}>{t("খাদ্য ভাতা (Food Allowance)", "Food Allowance")}</span>
                <span style={{ fontWeight: "900", color: "#fff", fontSize: "1.15rem" }}>৳{result.food.toLocaleString()} · {t("মোট ভাতা", "Total")} ৳{result.allowance.toLocaleString()}</span>
              </div>
            </>
          )}
        </div>

        <div className="glass-card" style={{ textAlign: "center", border: "1px solid #444", background: "rgba(30, 30, 30, 0.9)", padding: "18px", borderRadius: "10px", marginBottom: "18px" }}>
          <div style={{ color: "var(--secondary)", marginBottom: "4px", fontSize: "0.85rem", fontWeight: "bold" }}>YOUR OT RATE (HOURLY)</div>
          <div style={{ fontSize: "2.3rem", fontWeight: "800", color: "#fff", fontFamily: "'Courier New', monospace" }}>
            ৳{result.hourlyRate.toFixed(2)}
          </div>
          <div style={{ fontSize: "0.78rem", color: "#888" }}>(Basic / 208) × 2</div>
        </div>

        {/* Condition #4 (+৳2,000) Checker */}
        <details className="glass-card" style={{ padding: "14px", marginBottom: "16px", background: "rgba(189,0,255,0.06)", border: "1px solid rgba(189,0,255,0.28)" }}>
          <summary style={{ cursor: "pointer", color: "#e879f9", fontWeight: 700, fontSize: "0.88rem" }}>
            <i className="ri-shield-star-line"></i> {t("+৳২,০০০ ন্যূনতম বৃদ্ধি চেকার", "+৳2,000 Minimum Raise Checker")}
          </summary>
          <div style={{ marginTop: "12px", display: "grid", gap: "10px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div>
                <label style={{ fontSize: "0.72rem" }}>{t("বর্তমান মোট মজুরি", "Current Total Wage")}</label>
                <input aria-label={t("সমন্বয়ের আগের বর্তমান মোট মজুরি", "Current total wage before the adjustment")} type="number" value={prev2023Gross} onChange={(e) => setPrev2023Gross(e.target.value)} style={{ padding: "8px", width: "100%", borderRadius: "6px" }} />
              </div>
              <div>
                <label style={{ fontSize: "0.72rem" }}>{t("নতুন গ্রেডের নিম্নতম", "2026 Grade Minimum")}</label>
                <select aria-label={t("২০২৬ গ্রেডের ফ্লোর বেতন", "2026 grade floor salary")} value={gradeFloorGross} onChange={(e) => setGradeFloorGross(Number(e.target.value))} style={{ padding: "8px", width: "100%", borderRadius: "6px", background: "#111", color: "#fff" }}>
                  {[...RMG_2026_GRADES, ...RMG_2026_STAFF_GRADES].filter((g) => !g.consolidated && !g.apprentice).map((g) => (
                    <option key={g.id} value={g.gross}>{g.label} (৳{g.gross.toLocaleString()})</option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ padding: "10px", borderRadius: "8px", background: "rgba(0,0,0,0.35)", fontSize: "0.82rem", lineHeight: 1.6 }}>
              <div>{t("নিশ্চিত নতুন গ্রস:", "Guaranteed Gross:")} <b style={{ color: "var(--primary)", fontSize: "1rem" }}>৳{cond4.guaranteedGross.toLocaleString()}</b></div>
              <div>{t("বর্তমান থেকে বৃদ্ধি:", "Increase over current:")} <b style={{ color: "#4ade80" }}>+৳{cond4.raiseFrom2023.toLocaleString()}</b></div>
              <div style={{ fontSize: "0.74rem", color: "#ccc" }}>
                {cond4.triggeredByCondition4
                  ? t("বর্তমান মজুরি + ৳২,০০০ গ্রেডের নিম্নতমের চেয়ে বেশি — তাই এটিই প্রাপ্য।", "Current wage + ৳2,000 is above the grade minimum, so that amount applies.")
                  : t("গ্রেডের নিম্নতমই বেশি — তাই নতুন গ্রেডের নিম্নতম পাবেন।", "The grade minimum is higher than current wage + ৳2,000.")}
              </div>
              <button
                type="button"
                onClick={() => setFormData((p) => ({ ...p, salaryStructure: "rmg-2026", gross: cond4.guaranteedGross }))}
                style={{ marginTop: "8px", padding: "7px 12px", borderRadius: "6px", border: 0, background: "var(--primary)", color: "#000", fontWeight: 700, cursor: "pointer", fontSize: "0.76rem" }}
              >
                {t("এই বেতন ক্যালকুলেটরে বসান", "Apply to Calculator")}
              </button>
            </div>
          </div>
        </details>

        {/* 5% Annual Increment Calculator */}
        <details className="glass-card" style={{ padding: "14px", marginBottom: "18px", background: "rgba(255,213,0,0.05)", border: "1px solid rgba(255,213,0,0.28)" }}>
          <summary style={{ cursor: "pointer", color: "#ffd500", fontWeight: 700, fontSize: "0.88rem" }}>
            <i className="ri-line-chart-line"></i> {t("৫% বার্ষিক ইনক্রিমেন্ট ক্যালকুলেটর", "5% Annual Increment Projector")}
          </summary>
          <div style={{ marginTop: "12px", display: "grid", gap: "10px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div>
                <label style={{ fontSize: "0.72rem" }}>{t("বার্ষিক হার (%)", "Annual Rate (%)")}</label>
                <input aria-label={t("বার্ষিক ইনক্রিমেন্ট হার শতাংশ", "Annual increment percent")} type="number" step="0.5" value={incrementPct} onChange={(e) => setIncrementPct(e.target.value)} style={{ padding: "8px", width: "100%", borderRadius: "6px" }} />
              </div>
              <div>
                <label style={{ fontSize: "0.72rem" }}>{t("কত বছর (১–৫)", "Years (1–5)")}</label>
                <input aria-label={t("ইনক্রিমেন্টের বছর সংখ্যা", "Increment years")} type="number" min="1" max="5" value={incrementYears} onChange={(e) => setIncrementYears(e.target.value)} style={{ padding: "8px", width: "100%", borderRadius: "6px" }} />
              </div>
            </div>
            <div style={{ display: "grid", gap: "6px" }}>
              {incPlan.projections.map((row) => (
                <div key={row.year} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.78rem", background: "rgba(0,0,0,0.3)", padding: "8px 10px", borderRadius: "6px" }}>
                  <span>{t(`বছর ${row.year}`, `Year ${row.year}`)} · Basic ৳{row.basic.toLocaleString()}</span>
                  <span style={{ color: "#ffd500", fontWeight: 700 }}>৳{row.gross.toLocaleString()} (OT ৳{row.hourlyRate.toFixed(2)})</span>
                </div>
              ))}
            </div>
          </div>
        </details>

        {/* Salary History Timeline */}
        {salaryHistory.length > 0 && (
          <div className="glass-card" style={{ padding: "14px", marginBottom: "18px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.12)" }}>
            <div style={{ fontSize: "0.82rem", color: "var(--primary)", fontWeight: 700, marginBottom: "8px" }}>
              <i className="ri-history-line"></i> {t("বেতন পরিবর্তনের ইতিহাস (Effective Month)", "Salary History (Effective Month)")}
            </div>
            <div style={{ display: "grid", gap: "6px" }}>
              {salaryHistory.map((h) => (
                <div key={h.from} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.76rem", padding: "6px 8px", borderRadius: "6px", background: "rgba(0,0,0,0.3)" }}>
                  <span style={{ color: "#ccc" }}>{h.from === "0000-00" ? t("প্রাথমিক", "Initial") : h.from}</span>
                  <span style={{ color: "#fff", fontWeight: 700 }}>৳{num(h.gross).toLocaleString()} · OT ৳{num(h.hourlyRate).toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bill Rates & Quick-OT Thresholds */}
        <div className="section-label" style={{ marginBottom: "10px", color: "var(--primary)", fontWeight: "bold" }}>{t("বিল রেট ও অটো সীমা", "Bill Rates & Auto Thresholds")}</div>
        <div className="form-row" style={{ display: "flex", gap: "10px", marginBottom: "14px" }}>
          <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
            <label htmlFor="setting-tiffin-rate">Tiffin (৳)</label>
            <input id="setting-tiffin-rate" aria-label={t("টিফিন বিলের হার টাকা", "Tiffin bill rate in taka")} type="number" name="tiffinRate" value={formData.tiffinRate} onChange={handleChange} style={{ width: "100%", padding: "8px", background: "#111", border: "1px solid #333", color: "#fff", borderRadius: "5px" }} />
          </div>
          <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
            <label htmlFor="setting-night-rate">Night (৳)</label>
            <input id="setting-night-rate" aria-label={t("নাইট বিলের হার টাকা", "Night bill rate in taka")} type="number" name="nightRate" value={formData.nightRate} onChange={handleChange} style={{ width: "100%", padding: "8px", background: "#111", border: "1px solid #333", color: "#fff", borderRadius: "5px" }} />
          </div>
        </div>
        <div className="form-row" style={{ display: "flex", gap: "10px", marginBottom: "18px" }}>
          <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
            <label>{t("অটো টিফিন (ঘণ্টা)", "Auto Tiffin (hrs)")}</label>
            <input aria-label={t("অটো টিফিনের ন্যূনতম ঘণ্টা", "Minimum hours for auto tiffin")} type="number" step="0.5" name="tiffinMinHours" value={formData.tiffinMinHours} onChange={handleChange} style={{ width: "100%", padding: "8px", background: "#111", border: "1px solid #333", color: "#fff", borderRadius: "5px" }} />
          </div>
          <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
            <label>{t("অটো নাইট (ঘণ্টা)", "Auto Night (hrs)")}</label>
            <input aria-label={t("অটো নাইট বিলের ন্যূনতম ঘণ্টা", "Minimum hours for auto night bill")} type="number" step="0.5" name="nightMinHours" value={formData.nightMinHours} onChange={handleChange} style={{ width: "100%", padding: "8px", background: "#111", border: "1px solid #333", color: "#fff", borderRadius: "5px" }} />
          </div>
        </div>

        <div className="section-label" style={{ marginBottom: "10px", color: "var(--primary)", fontWeight: "bold" }}>{t("সেভিংস ও বেতন দিবস", "Savings & Pay Day")}</div>
        <div className="form-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "10px" }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>{t("সেভিংস %", "Savings %")}</label>
            <input aria-label={t("সেভিংস লক্ষ্যমাত্রা শতাংশ", "Savings target percent")} type="number" name="savingsGoal" value={formData.savingsGoal} onChange={handleChange} style={{ width: "100%", padding: "8px", borderRadius: "5px" }} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>{t("বেতন দিবস", "Pay Day")}</label>
            <input aria-label={t("মাসের বেতন দিবস", "Pay day of month")} type="number" min="1" max="28" name="payDay" value={formData.payDay} onChange={handleChange} style={{ width: "100%", padding: "8px", borderRadius: "5px" }} />
          </div>
        </div>
        <div style={{ marginBottom: "20px", padding: "8px 10px", borderRadius: "5px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", fontSize: "0.78rem", color: "#9eeeff", lineHeight: 1.5 }}>
          {t("সব দিন একই OT হার — স্বয়ংক্রিয় দ্বিগুণ হিসাব বন্ধ। কারখানা বাড়তি দিলে আলাদা বিল হিসেবে যোগ করুন।", "Same OT rate every day — auto-doubling is off. If your factory pays extra, add it as a separate bill.")}
        </div>

        <div className="form-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "18px" }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>{t("মাসিক OT টার্গেট (ঘণ্টা)", "Monthly OT Target (hrs)")}</label>
            <input aria-label={t("মাসিক OT লক্ষ্যমাত্রা ঘণ্টা", "Monthly OT target hours")} type="number" min="0" step="1" name="monthlyTargetOt" value={formData.monthlyTargetOt} onChange={handleChange} placeholder="0 = Off" style={{ width: "100%", padding: "8px", borderRadius: "5px" }} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>{t("দৈনিক রিমাইন্ডার সময়", "Daily Reminder Time")}</label>
            <input aria-label={t("দৈনিক রিমাইন্ডারের সময়", "Daily reminder time")} type="time" name="reminderTime" value={formData.reminderTime} onChange={handleChange} disabled={!formData.reminderEnabled} style={{ width: "100%", padding: "8px", borderRadius: "5px", opacity: formData.reminderEnabled ? 1 : 0.45 }} />
          </div>
        </div>
        <div className="glass-card" style={{ padding: "10px 12px", marginBottom: "20px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
          <div style={{ fontSize: "0.78rem", color: "#ddd" }}>
            <i className="ri-alarm-line" style={{ color: "var(--primary)" }}></i> {t("আজকের OT সেভ করার রিমাইন্ডার", "Local Daily OT Reminder")}
          </div>
          <button
            type="button"
            onClick={async () => {
              const turningOn = !formData.reminderEnabled;
              if (turningOn && typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
                try { await Notification.requestPermission(); } catch {}
              }
              setFormData((p) => ({ ...p, reminderEnabled: turningOn }));
            }}
            style={{
              padding: "6px 12px",
              borderRadius: "8px",
              border: `1px solid ${formData.reminderEnabled ? "#4ade80" : "rgba(255,255,255,0.2)"}`,
              background: formData.reminderEnabled ? "rgba(74,222,128,0.16)" : "rgba(255,255,255,0.05)",
              color: formData.reminderEnabled ? "#4ade80" : "#ccc",
              fontWeight: 700,
              fontSize: "0.75rem",
              cursor: "pointer",
            }}
          >
            {formData.reminderEnabled ? t("চালু", "ON") : t("বন্ধ", "OFF")}
          </button>
        </div>

        <div className="section-label" style={{ marginBottom: "10px", color: "var(--primary)", fontWeight: "bold" }}>{t("প্রোফাইল তথ্য", "Profile Info")}</div>
        <div className="form-group" style={{ marginBottom: "15px" }}>
          <label>{t("আপনার নাম", "Your Name")}</label>
          <input aria-label={t("আপনার নাম", "Your name")} type="text" name="name" value={formData.name} onChange={handleChange} style={{ width: "100%", padding: "10px", borderRadius: "5px" }} />
        </div>
        <div className="form-group" style={{ marginBottom: "20px" }}>
          <label>{t("ফ্লোর / ইউনিট", "Floor / Unit")}</label>
          <input aria-label={t("ফ্লোর বা ইউনিট", "Floor or unit")} type="text" name="floor" value={formData.floor} onChange={handleChange} style={{ width: "100%", padding: "10px", borderRadius: "5px" }} />
        </div>

        {/* 4-Digit Offline App Lock PIN & Final Gazette Watch */}
        <div className="glass-card" style={{ padding: "14px", marginBottom: "18px", background: "rgba(189,0,255,0.06)", border: "1px solid rgba(189,0,255,0.28)" }}>
          <div style={{ color: "#e5a3ff", fontWeight: 700, fontSize: "0.84rem", marginBottom: "8px" }}>
            <i className="ri-lock-password-line"></i> {t("৪-ডিজিট অ্যাপ লক PIN (১০০% অফলাইন)", "4-Digit Offline App Lock PIN")}
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              type="password"
              aria-label={pinEnabled ? t("নতুন ৪-ডিজিট PIN", "New 4-digit PIN") : t("৪ সংখ্যার PIN দিন", "Set 4-digit PIN")}
              inputMode="numeric"
              maxLength={4}
              placeholder={pinEnabled ? t("নতুন ৪-ডিজিট PIN", "New 4-digit PIN") : t("৪ সংখ্যার PIN দিন", "Set 4-digit PIN")}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              style={{ flex: 1, padding: "9px 11px", borderRadius: "8px", letterSpacing: newPin ? "4px" : "normal", textAlign: "center" }}
            />
            <button
              type="button"
              onClick={async () => {
                if (!/^\d{4}$/.test(newPin)) {
                  await showDialog({ title: t("সঠিক নয়", "Invalid"), message: t("অবশ্যই ঠিক ৪টি সংখ্যা দিন (যেমন ১২৩৪)।", "Please enter exactly 4 digits."), type: "info" });
                  return;
                }
                const digest = await hashPin(newPin);
                localStorage.setItem(PIN_STORAGE_KEY, digest);
                setPinEnabled(true);
                setNewPin("");
                window.dispatchEvent(new Event("my_ot_pin_changed"));
                await showDialog({ title: t("PIN চালু হয়েছে", "PIN Enabled"), message: t("পরবর্তীবার অ্যাপ খুললে এই ৪-ডিজিট PIN চাইবে। (সার্ভার নেই, তাই PIN মনে রাখুন!)", "App will now ask for this PIN when opened. Remember it — there is no server reset!"), type: "success" });
              }}
              style={{ background: "#9333ea", color: "#fff", border: 0, padding: "9px 13px", borderRadius: "8px", fontWeight: 700, cursor: "pointer", fontSize: "0.78rem" }}
            >
              {pinEnabled ? t("বদলান", "Update") : t("চালু করুন", "Enable")}
            </button>
            {pinEnabled && (
              <button
                type="button"
                onClick={async () => {
                  localStorage.removeItem(PIN_STORAGE_KEY);
                  setPinEnabled(false);
                  window.dispatchEvent(new Event("my_ot_pin_changed"));
                  await showDialog({ title: t("PIN বন্ধ", "PIN Removed"), message: t("অ্যাপ লক বন্ধ করা হয়েছে।", "App lock PIN has been disabled."), type: "info" });
                }}
                style={{ background: "rgba(255,56,56,0.18)", color: "#ff6b6b", border: "1px solid #ff5555", padding: "9px 11px", borderRadius: "8px", fontWeight: 700, cursor: "pointer", fontSize: "0.78rem" }}
              >
                {t("বন্ধ", "Off")}
              </button>
            )}
          </div>
          <div style={{ fontSize: "0.68rem", color: "#aaa", marginTop: "7px" }}>
            ● {pinEnabled ? t("অ্যাপ লক সক্রিয় (SHA-256 হ্যাশ শুধু ফোনেই সেভ)", "App lock active (salted digest stored locally)") : t("বর্তমানে বন্ধ আছে", "Currently disabled")}
          </div>
        </div>

        <div className="glass-card" style={{ padding: "12px 14px", marginBottom: "18px", background: "rgba(255,213,0,0.06)", border: "1px solid rgba(255,213,0,0.28)", fontSize: "0.76rem" }}>
          <div style={{ color: "#ffd500", fontWeight: 700, marginBottom: "4px" }}>
            <i className="ri-government-line"></i> {t("RMG ২০২৬ গেজেট: চূড়ান্ত", "RMG 2026 Gazette: Final")}
          </div>
          <div style={{ color: "#ddd", lineHeight: 1.5 }}>
            {t("বর্তমান ডেটা: চূড়ান্ত গেজেট — প্রজ্ঞাপন ২৯ ডিসেম্বর ২০২৬, কার্যকর ১ ডিসেম্বর ২০২৬। ডিসেম্বরের বেতন থেকেই নতুন হার প্রযোজ্য। আপনার পে-স্লিপের সাথে মিলিয়ে নিন; কারখানা বেশি দিলে Custom গ্রস বসান।", "Current data: final Gazette — notified Dec 29, 2026, effective Dec 1, 2026. The new rates apply from the December salary. Check against your pay slip; enter a custom gross if your factory pays more.")}
          </div>
        </div>

        {/* On-Device Storage & JSON Backup (no login; records never leave the phone) */}
        <div className="glass-card p-3" style={{ background: "rgba(0, 180, 140, 0.10)", border: "1px solid rgba(0, 180, 140, 0.35)", padding: "16px", borderRadius: "12px", marginBottom: "20px" }}>
          <div style={{ color: "#4ade80", marginBottom: "8px", fontWeight: "bold" }}>
            <i className="ri-smartphone-line"></i> {t("নিজস্ব ডিভাইস স্টোরেজ ও ব্যাকআপ (লগইন ছাড়া)", "On-Device Storage & Backup (No Login)")}
          </div>
          <p style={{ fontSize: "0.8rem", color: "#ccc", marginBottom: "12px", lineHeight: 1.6 }}>
            {t(
              "কোনো অ্যাকাউন্ট বা লগইন নেই। আপনার সব হিসাব শুধু এই ফোনেই সেভ থাকে — কোনো সার্ভারে যায় না। Backup চাপলে Android-এর Save dialog বা browser download খুলবে; ফাইলের জায়গা নিজে বেছে নিন।",
              "No account or login. Your records stay on this phone and are never sent to a server. Tap Backup, then choose a save location in Android or your browser."
            )}
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button type="button" onClick={handleExportBackup} style={{ flex: 1, minWidth: "130px", background: "#059669", color: "#fff", border: 0, padding: "11px", borderRadius: "8px", fontWeight: 700, cursor: "pointer" }}>
              <i className="ri-download-2-line"></i> {t("ফোনে Backup সেভ", "Save Backup JSON")}
            </button>
            <label style={{ flex: 1, minWidth: "130px", textAlign: "center", background: "#262626", border: "1px solid #444", color: "#fff", padding: "11px", borderRadius: "8px", fontWeight: 700, cursor: "pointer" }}>
              <i className="ri-upload-2-line"></i> {t("ফোন থেকে Restore", "Restore JSON")}
              <input type="file" accept="application/json,.json" onChange={handleImportBackup} style={{ display: "none" }} />
            </label>
          </div>
          <div style={{ marginTop: "10px", color: "#9fe8cb", fontSize: "0.75rem", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "6px" }}>
            <span>{t("সংরক্ষিত এন্ট্রি:", "Saved entries:")} <b>{entries.length}</b></span>
            <span>● {storagePersisted === true ? t("Persistent সুরক্ষা চালু", "Persistent storage on") : t("লোকাল স্টোরেজ সক্রিয়", "Local storage active")}</span>
          </div>
        </div>

        <button type="button" className="btn-primary" onClick={handleSave}>
          {t("কনফিগারেশন সেভ করুন", "Save Configuration")}
        </button>

        <div className="glass-card" style={{ marginTop: "20px", padding: "14px", background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.08)", fontSize: "0.76rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <span style={{ color: "#e5e7eb", fontWeight: 700 }}><i className="ri-shield-check-line" style={{ color: "#4ade80" }}></i> {t("অ্যাপ তথ্য ও প্রাইভেসি নীতি", "About & Legal")}</span>
            <span style={{ color: "#9eeeff", fontWeight: 800, fontSize: "0.72rem" }}>v{APP_VERSION}</span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <a href="https://myovertimebd.com/privacy-policy.html" target="_blank" rel="noopener noreferrer" style={{ color: "#7dd3fc", textDecoration: "none", padding: "5px 9px", borderRadius: "6px", border: "1px solid rgba(125,211,252,0.28)", background: "rgba(14,165,233,0.08)" }}>{t("প্রাইভেসি পলিসি", "Privacy Policy")}</a>
            <a href="https://myovertimebd.com/terms.html" target="_blank" rel="noopener noreferrer" style={{ color: "#d1d5db", textDecoration: "none", padding: "5px 9px", borderRadius: "6px", border: "1px solid rgba(255,255,255,0.16)", background: "rgba(255,255,255,0.04)" }}>{t("শর্তাবলি", "Terms")}</a>
          </div>
          <label style={{ display: "flex", alignItems: "flex-start", gap: "8px", marginTop: "12px", color: "#cbd5e1", lineHeight: 1.5, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={!statsOff}
              onChange={(e) => {
                const off = !e.target.checked;
                try {
                  if (off) localStorage.setItem(STATS_OFF_KEY, "1");
                  else localStorage.removeItem(STATS_OFF_KEY);
                } catch {}
                setStatsOff(off);
              }}
              style={{ width: "auto", marginTop: "3px" }}
            />
            <span>
              {t(
                "বেনামি ব্যবহার-গণনা চালু — দিনে একবার শুধু অ্যাপের ভার্সন ও একটি এলোমেলো নম্বর যায়; তা থেকে আনুমানিক জেলা ধরা হয়। নাম, বেতন, OT বা কোনো হিসাব কখনো যায় না।",
                "Anonymous usage count on — once a day only the app version and a random number are sent; an approximate district is derived from it. Your name, salary, OT and records are never sent."
              )}
            </span>
          </label>
        </div>

        <div style={{ marginTop: "20px", textAlign: "center" }}>
          <button
            type="button"
            onClick={async () => {
              const ok = await showDialog({
                title: t("সব ডেটা রিসেট করুন", "Reset Data"),
                message: t("এতে এই ডিভাইসের সব লোকাল ডেটা মুছে যাবে। আপনি কি নিশ্চিত?", "This will clear all local data on this device. Are you sure?"),
                type: "danger",
              });
              if (ok) clearData();
            }}
            style={{ background: "transparent", border: "1px solid #ff3838", color: "#ff3838", padding: "10px 20px", borderRadius: "8px", cursor: "pointer", width: "100%", textTransform: "uppercase", fontWeight: "bold" }}
          >
            {t("লোকাল ডেটা রিসেট করুন", "Reset Local Data")}
          </button>
        </div>
      </div>
    </section>
  );
}
