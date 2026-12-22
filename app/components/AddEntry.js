"use client";

import { useState } from "react";
import { useAppContext } from "../AppContext";
import { calculatePunchOt, getAutoBills } from "../lib/pay.mjs";

const getTodayDate = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function AddEntry({ setActiveTab }) {
  const context = useAppContext();
  const key = context.editingEntry ? `edit-${context.editingEntry.id}` : "new-entry";
  return <AddEntryForm key={key} context={context} setActiveTab={setActiveTab} />;
}

function AddEntryForm({ context, setActiveTab }) {
  const { entries, addEntry, updateEntry, editingEntry, setEditingEntry, settings, showDialog, t } = context;
  const isEditing = Boolean(editingEntry);

  const [type, setType] = useState(editingEntry?.type || "work");
  const [date, setDate] = useState(editingEntry?.date || getTodayDate());
  const [ot, setOt] = useState(editingEntry?.ot !== undefined && editingEntry?.ot !== 0 ? String(editingEntry.ot) : editingEntry?.type === "work" ? "0" : "");
  const [tiffin, setTiffin] = useState(Boolean(editingEntry?.tiffin));
  const [night, setNight] = useState(Boolean(editingEntry?.night));
  const [friday, setFriday] = useState(editingEntry?.friday ? String(editingEntry.friday) : "");
  const [amount, setAmount] = useState(editingEntry?.amount ? String(editingEntry.amount) : "");
  const [punchIn, setPunchIn] = useState("08:00");
  const [punchOut, setPunchOut] = useState("19:00");
  const [breakMin, setBreakMin] = useState("60");
  const [showPunchCalc, setShowPunchCalc] = useState(false);

  const tiffinMin = Number.isFinite(Number(settings.tiffinMinHours)) ? Number(settings.tiffinMinHours) : 4;
  const nightMin = Number.isFinite(Number(settings.nightMinHours)) ? Number(settings.nightMinHours) : 7;

  const handleOtChange = (e) => {
    const val = parseFloat(e.target.value) || 0;
    const auto = getAutoBills(val, settings);
    setOt(e.target.value);
    setTiffin(auto.tiffin);
    setNight(auto.night);
  };

  const handleCancelEdit = () => {
    setEditingEntry(null);
    if (setActiveTab) setActiveTab("history");
  };

  const handleSave = async () => {
    if (!date) {
      await showDialog({ title: t("প্রয়োজন", "Required"), message: t("অনুগ্রহ করে তারিখ নির্বাচন করুন।", "Please select a date"), type: "info" });
      return;
    }

    if (type === "work") {
      const hours = Number(ot || 0);
      if (!Number.isFinite(hours) || hours < 0 || hours > 24 || Number(friday || 0) < 0) {
        await showDialog({ title: t("সঠিক নয়", "Invalid"), message: t("OT ০ থেকে ২৪ ঘণ্টার মধ্যে দিন, টাকা ঋণাত্মক হবে না।", "OT must be between 0 and 24 hours; amounts cannot be negative."), type: "info" });
        return;
      }
    } else if (!Number.isFinite(Number(amount || 0)) || Number(amount || 0) < 0) {
      await showDialog({ title: t("সঠিক নয়", "Invalid"), message: t("টাকার পরিমাণ ঋণাত্মক হবে না।", "Amount cannot be negative."), type: "info" });
      return;
    }

    const payload = {
      type,
      date,
      ot: type === "work" ? parseFloat(ot) || 0 : 0,
      tiffin: type === "work" ? tiffin : false,
      night: type === "work" ? night : false,
      friday: type === "work" ? parseFloat(friday) || 0 : 0,
      amount: type !== "work" ? parseFloat(amount) || 0 : 0,
    };

    const existing = entries.find(
      (e) => e.date === date && (e.type || "work") === type && (!isEditing || e.id !== editingEntry.id)
    );
    if (existing) {
      const confirmed = await showDialog({
        title: t("একই তারিখে এন্ট্রি আছে", "Duplicate"),
        message: t("এই তারিখের জন্য একটি এন্ট্রি আগেই আছে। তবুও সেভ করবেন?", "An entry for this date already exists. Save anyway?"),
        type: "confirm",
      });
      if (!confirmed) return;
    }

    if (isEditing) {
      updateEntry(editingEntry.id, payload);
      setEditingEntry(null);
      await showDialog({
        title: t("আপডেট হয়েছে!", "Updated!"),
        message: t("আপনার রেকর্ড সফলভাবে আপডেট করা হয়েছে।", "Your record has been updated successfully."),
        type: "success",
      });
      if (setActiveTab) setActiveTab("history");
      return;
    }

    addEntry({ id: Date.now().toString(), ...payload });

    await showDialog({
      title: t("সেভ হয়েছে!", "Saved!"),
      message: t("আপনার রেকর্ড সফলভাবে সংরক্ষিত হয়েছে।", "Your record has been saved successfully."),
      type: "success",
    });

    setDate(getTodayDate());
    setType("work");
    setOt("");
    setFriday("");
    setAmount("");
    setTiffin(false);
    setNight(false);

    if (setActiveTab) setActiveTab("dashboard");
  };

  return (
    <section className="view active animate-fade-in pb-24">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
        <div className="page-title" style={{ marginBottom: 0 }}>
          {isEditing ? t("এন্ট্রি সম্পাদনা", "Edit Entry") : t("নতুন এন্ট্রি", "New Entry")}
        </div>
        {isEditing && (
          <button
            type="button"
            onClick={handleCancelEdit}
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.18)", color: "#ddd", padding: "6px 12px", borderRadius: "8px", cursor: "pointer", fontSize: "0.78rem" }}
          >
            {t("বাতিল", "Cancel")}
          </button>
        )}
      </div>

      <form className="glass-form" onSubmit={(e) => e.preventDefault()}>
        <div className="glass-card form-card">
          <div className="form-group">
            <label htmlFor="entry-type">{t("এন্ট্রির ধরন", "Entry Type")}</label>
            <select
              id="entry-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              style={{ width: "100%", padding: "12px", borderRadius: "8px" }}
            >
              <option value="work">{t("ওভারটাইম / কাজ", "Overtime / Work")}</option>
              <option value="friday-off">{t("শুক্রবার ছুটি (কাজ নেই)", "Friday Off (No Work)")}</option>
              <option value="leave">{t("ছুটি (Leave)", "Leave (Chuti)")}</option>
              <option value="eid-bonus">{t("ঈদ বোনাস", "Eid Bonus")}</option>
              <option value="earned-leave">{t("বার্ষিক অর্জিত ছুটি", "Yearly Earned Leave")}</option>
              <option value="advance">{t("অগ্রিম নেওয়া (Advance - বাদ যাবে)", "Salary Advance (Deduction)")}</option>
              <option value="deduction">{t("কর্তন / স্ট্যাম্প ফি (Deduction)", "Cut / Stamp Fee (Deduction)")}</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="entry-date">{t("তারিখ", "Date")}</label>
            <input id="entry-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>

          {type === "work" && (
            <div id="group-work">
              <div className="form-group">
                <label htmlFor="entry-ot" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                  <span>{t("ওভারটাইম (ঘণ্টা)", "Overtime (Hours)")}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <button
                    type="button"
                    onClick={() => setShowPunchCalc((v) => !v)}
                    style={{ background: "rgba(255,213,0,0.12)", border: "1px solid #ffd500", color: "#ffd500", padding: "4px 9px", borderRadius: "15px", fontSize: "0.7rem", cursor: "pointer" }}
                  >
                    <i className="ri-time-line"></i> {t("পাঞ্চ হিসাব", "Punch")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
                      if (!Recognition) {
                        showDialog({ title: t("ভয়েস এন্ট্রি", "Voice Entry"), message: t("এই ব্রাউজারে ভয়েস ইনপুট চলে না। সংখ্যাটি লিখে দিন।", "Voice input is not supported in this browser."), type: "info" });
                        return;
                      }
                      const recognition = new Recognition();
                      recognition.lang = "bn-BD";
                      recognition.onerror = () => {
                        showDialog({ title: t("ভয়েস এন্ট্রি ব্যর্থ", "Voice Error"), message: t("মাইক্রোফোন অনুমতি দিন অথবা সংখ্যাটি লিখে দিন।", "Allow microphone access or type the number manually."), type: "info" });
                      };
                      recognition.start();
                      recognition.onresult = (event) => {
                        const speech = event.results[0][0].transcript;
                        const numMap = {
                          "শূন্য": 0, "এক": 1, "দুই": 2, "তিন": 3, "চার": 4,
                          "পাঁচ": 5, "ছয়": 6, "সাত": 7, "আট": 8, "নয়": 9, "দশ": 10,
                          "আধা": 0.5, "দেড়": 1.5, "আড়াই": 2.5,
                        };
                        let foundNum = null;
                        const digits = speech.match(/\d+(\.\d+)?/);
                        if (digits) foundNum = parseFloat(digits[0]);
                        else {
                          for (const key in numMap) {
                            if (speech.includes(key)) { foundNum = numMap[key]; break; }
                          }
                        }
                        if (foundNum !== null) {
                          handleOtChange({ target: { value: foundNum.toString() } });
                          showDialog({ title: t("ভয়েস এন্ট্রি", "Voice Entry"), message: t(`বুঝেছি: "${speech}" (${foundNum} ঘণ্টা)`, `Heard: "${speech}" (${foundNum}h)`), type: "success" });
                        } else {
                          showDialog({ title: t("সংখ্যা পাওয়া যায়নি", "No Number Found"), message: t(`আপনি বলেছেন: "${speech}", কিন্তু সংখ্যা পাওয়া যায়নি।`, `Heard: "${speech}", no number detected.`), type: "info" });
                        }
                      };
                    }}
                    style={{ background: "rgba(0,243,255,0.1)", border: "1px solid var(--primary)", color: "var(--primary)", padding: "4px 10px", borderRadius: "15px", fontSize: "0.75rem", cursor: "pointer" }}
                  >
                    <i className="ri-mic-line"></i> {t("মুখে বলুন", "Voice")}
                  </button>
                  </span>
                </label>
                {showPunchCalc && (
                  <div style={{ background: "rgba(255,213,0,0.06)", border: "1px solid rgba(255,213,0,0.28)", borderRadius: "10px", padding: "10px", marginBottom: "10px", fontSize: "0.76rem" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 0.7fr", gap: "6px", marginBottom: "8px" }}>
                      <div>
                        <small style={{ color: "#aaa" }}>{t("পাঞ্চ-ইন", "In")}</small>
                        <input type="time" aria-label={t("পাঞ্চ-ইন সময়", "Punch-in time")} value={punchIn} onChange={(e) => setPunchIn(e.target.value)} style={{ padding: "6px", fontSize: "0.8rem" }} />
                      </div>
                      <div>
                        <small style={{ color: "#aaa" }}>{t("পাঞ্চ-আউট", "Out")}</small>
                        <input type="time" aria-label={t("পাঞ্চ-আউট সময়", "Punch-out time")} value={punchOut} onChange={(e) => setPunchOut(e.target.value)} style={{ padding: "6px", fontSize: "0.8rem" }} />
                      </div>
                      <div>
                        <small style={{ color: "#aaa" }}>{t("বিরতি(মি.)", "Break")}</small>
                        <input type="number" min="0" aria-label={t("বিরতির সময় মিনিটে", "Break minutes")} value={breakMin} onChange={(e) => setBreakMin(e.target.value)} style={{ padding: "6px", fontSize: "0.8rem" }} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const res = calculatePunchOt({ punchIn, punchOut, breakMinutes: Number(breakMin) || 0, regularHours: 8 });
                        if (res.valid) {
                          handleOtChange({ target: { value: String(res.otHours) } });
                          showDialog({
                            title: t("পাঞ্চ হিসাব সম্পন্ন", "Punch OT Calculated"),
                            message: t(`মোট ডিউটি ${res.totalWorkedHours} ঘণ্টা → ৮ ঘণ্টা বাদে OT = ${res.otHours} ঘণ্টা${res.isOvernight ? " (নাইট শিফট)" : ""}`, `Total ${res.totalWorkedHours}h worked → OT = ${res.otHours}h${res.isOvernight ? " (overnight)" : ""}`),
                            type: "success",
                          });
                        }
                      }}
                      style={{ width: "100%", background: "#ffd500", color: "#000", border: 0, borderRadius: "7px", padding: "7px", fontWeight: 800, cursor: "pointer" }}
                    >
                      {t("OT ঘন্টা বের করে বসান (৮ ঘণ্টা ডিউটি বাদে)", "Compute & Apply OT (8h regular)")}
                    </button>
                  </div>
                )}
                <div className="input-with-icon" style={{ position: "relative" }}>
                  <i className="ri-time-line" style={{ position: "absolute", left: "15px", top: "15px", color: "#888" }}></i>
                  <input id="entry-ot" aria-describedby="entry-ot-help" type="number" min="0" max="24" value={ot} onChange={handleOtChange} placeholder="0" step="0.5" style={{ paddingLeft: "45px" }} />
                  <small id="entry-ot-help" style={{ color: "#aaa", display: "block", marginTop: "5px", lineHeight: 1.45 }}>
                    * {t(`০–${tiffinMin - 1} ঘণ্টা: কোনো বিল নেই • ${tiffinMin}–${nightMin - 1} ঘণ্টা: অটো টিফিন • ${nightMin}+ ঘণ্টা: টিফিন + নাইট দুটোই`, `0–${tiffinMin - 1}h: None • ${tiffinMin}–${nightMin - 1}h: Auto Tiffin • ${nightMin}+h: Tiffin + Night`)}
                  </small>
                  {ot !== "" && (
                    <div style={{ marginTop: "6px", fontSize: "0.72rem", fontWeight: 700, color: night ? "#e879f9" : tiffin ? "#ffd500" : "#999" }}>
                      {night
                        ? t(`✓ অটো: টিফিন (+৳${settings.tiffinRate ?? 30}) + নাইট (+৳${settings.nightRate ?? 50}) যুক্ত হয়েছে`, `✓ Auto: Tiffin (+৳${settings.tiffinRate ?? 30}) + Night (+৳${settings.nightRate ?? 50}) added`)
                        : tiffin
                          ? t(`✓ অটো: টিফিন (+৳${settings.tiffinRate ?? 30}) যুক্ত হয়েছে`, `✓ Auto: Tiffin (+৳${settings.tiffinRate ?? 30}) added`)
                          : t(`কোনো টিফিন বা নাইট বিল যোগ হয়নি (${tiffinMin} ঘণ্টা থেকে শুরু)`, `No Tiffin or Night bill added (starts at ${tiffinMin}h)`)}
                    </div>
                  )}
                </div>
              </div>

              <div className="form-row">
                <div className="checkbox-card">
                  <input id="entry-tiffin" type="checkbox" checked={tiffin} onChange={(event) => setTiffin(event.target.checked)} />
                  <label htmlFor="entry-tiffin">
                    <i className="ri-restaurant-line"></i>
                    Tiffin (+{settings.tiffinRate ?? 30})
                  </label>
                </div>
                <div className="checkbox-card">
                  <input id="entry-night" type="checkbox" checked={night} onChange={(event) => setNight(event.target.checked)} />
                  <label htmlFor="entry-night">
                    <i className="ri-moon-clear-line"></i>
                    Night (+{settings.nightRate ?? 50})
                  </label>
                </div>
              </div>

              <div className="form-group" style={{ marginTop: "15px" }}>
                <label htmlFor="entry-friday">{t("শুক্রবার বিল (প্রযোজ্য হলে)", "Friday Bill (if applicable)")}</label>
                <div className="input-with-icon" style={{ position: "relative" }}>
                  <i className="ri-money-dollar-circle-line" style={{ position: "absolute", left: "15px", top: "15px", color: "#888" }}></i>
                  <input id="entry-friday" type="number" min="0" value={friday} onChange={(e) => setFriday(e.target.value)} placeholder="0" style={{ paddingLeft: "45px" }} />
                </div>
              </div>
            </div>
          )}

          {type !== "work" && (
            <div id="group-amount">
              <div className="form-group">
                <label htmlFor="entry-amount">{t("পরিমাণ (৳)", "Amount (৳)")}</label>
                <input id="entry-amount" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
              </div>
            </div>
          )}

          <button type="button" className="btn-primary" onClick={handleSave}>
            <i className={isEditing ? "ri-check-line" : "ri-save-3-line"}></i>{" "}
            {isEditing ? t("আপডেট সেভ করুন", "Save Changes") : t("রেকর্ড সেভ করুন", "Save Record")}
          </button>
        </div>
      </form>
    </section>
  );
}
