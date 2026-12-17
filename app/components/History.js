"use client";

import { useState, useMemo } from "react";
import { useAppContext } from "../AppContext";
import * as htmlToImage from "html-to-image";
import { calculateEntry, calculateMonth, entriesToCsv, formatDigits } from "../lib/pay.mjs";

export default function History({ initialMonth, setActiveTab }) {
  const { entries, deleteEntry, setEditingEntry, settings, showDialog, t } = useAppContext();
  const useBn = Boolean(settings.bnDigits);
  const fd = (v) => formatDigits(v, useBn);
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [selectedMonth, setSelectedMonth] = useState(initialMonth || currentMonthStr);
  const [previousInitialMonth, setPreviousInitialMonth] = useState(initialMonth);

  if (initialMonth !== previousInitialMonth) {
    setPreviousInitialMonth(initialMonth);
    if (initialMonth) setSelectedMonth(initialMonth);
  }

  const parseLocalDate = (dateStr) => {
    if (!dateStr) return new Date();
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d);
  };

  const monthOptions = useMemo(() => {
    const set = new Set();
    const current = new Date();
    set.add(`${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`);
    entries.forEach((e) => {
      if (!e.date) return;
      const [y, m] = e.date.split("-");
      set.add(`${y}-${m}`);
    });
    return Array.from(set).sort().reverse();
  }, [entries]);

  const filteredEntries = useMemo(() => {
    if (selectedMonth === "all") return [...entries].sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date));
    return entries
      .filter((e) => e.date && e.date.startsWith(selectedMonth))
      .sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date));
  }, [entries, selectedMonth]);

  const monthlySummary = useMemo(
    () => calculateMonth(entries, settings, selectedMonth),
    [entries, settings, selectedMonth]
  );

  const getMonthLabel = (ym) => {
    const [y, m] = ym.split("-");
    return new Date(y, m - 1).toLocaleString("default", { month: "long", year: "numeric" });
  };

  return (
    <section className="view active animate-fade-in" style={{ paddingBottom: "100px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", gap: "8px", flexWrap: "wrap" }}>
        <div className="page-title" style={{ marginBottom: 0 }}>{t("হিস্ট্রি", "History")}</div>
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          <button
            onClick={async () => {
              if (filteredEntries.length === 0) {
                await showDialog({ title: t("ডেটা নেই", "No Data"), message: t("এক্সপোর্ট করার মতো কোনো রেকর্ড নেই।", "No records available to export."), type: "info" });
                return;
              }
              const csv = entriesToCsv(filteredEntries, settings);
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = `MyOvertime-${selectedMonth}.csv`;
              document.body.appendChild(link);
              link.click();
              link.remove();
              URL.revokeObjectURL(url);
              await showDialog({ title: t("CSV সেভ হয়েছে", "CSV Exported"), message: t("Excel-এ খোলার জন্য CSV ফাইল ডাউনলোড হয়েছে।", "Excel-ready CSV file downloaded to your device."), type: "success" });
            }}
            className="btn-sm"
            style={{ background: "rgba(255, 213, 0, 0.14)", color: "#ffd500", border: "1px solid #ffd500", padding: "7px 10px", borderRadius: "8px", fontSize: "0.73rem", display: "flex", gap: "4px", alignItems: "center" }}
          >
            <i className="ri-file-excel-2-line"></i> CSV
          </button>
          <button
            onClick={async () => {
              if (selectedMonth === "all") {
                await showDialog({ title: t("মাস নির্বাচন করুন", "Select Month"), message: t("ছবি সেভ করতে একটি নির্দিষ্ট মাস সিলেক্ট করুন।", "Select a specific month to save image."), type: "info" });
                return;
              }
              const node = document.getElementById("monthly-summary-card");
              if (!node) return;
              try {
                const dataUrl = await htmlToImage.toPng(node, { backgroundColor: "#0a0a0f", pixelRatio: 2 });
                const link = document.createElement("a");
                link.download = `MyOvertime-Summary-${selectedMonth}.png`;
                link.href = dataUrl;
                document.body.appendChild(link);
                link.click();
                link.remove();
                await showDialog({ title: t("গ্যালারিতে সেভ হয়েছে", "Saved Image"), message: t("মাসিক সামারি ছবি আপনার ডিভাইসে ডাউনলোড হয়েছে।", "Monthly summary PNG saved to your device/gallery."), type: "success" });
              } catch (err) {
                console.error(err);
              }
            }}
            className="btn-sm"
            style={{ background: "rgba(0, 243, 255, 0.14)", color: "var(--primary)", border: "1px solid var(--primary)", padding: "7px 10px", borderRadius: "8px", fontSize: "0.75rem", display: "flex", gap: "4px", alignItems: "center" }}
          >
            <i className="ri-gallery-line"></i> {t("ছবি সেভ", "SAVE PNG")}
          </button>
          <button
            onClick={async () => {
              if (selectedMonth === "all") {
                await showDialog({ title: t("মাস নির্বাচন করুন", "Select Month"), message: t("কোনো নির্দিষ্ট মাস সিলেক্ট করে শেয়ার করুন।", "Select a specific month to share."), type: "info" });
                return;
              }
              const node = document.getElementById("monthly-summary-card");
              if (!node) return;
              try {
                const blob = await htmlToImage.toBlob(node, { backgroundColor: "#0a0a0a", style: { padding: "15px", borderRadius: "15px" } });
                const file = new File([blob], `OT-Summary-${selectedMonth}.png`, { type: "image/png" });
                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                  await navigator.share({ title: "OT Summary", files: [file] });
                } else {
                  const text = `*My Overtime - ${getMonthLabel(selectedMonth)} Summary*\n---------------------------\nOT Hours: ${monthlySummary.totalHrs.toFixed(1)}h\nOT Earnings: ৳${Math.round(monthlySummary.otEarnings)}\nTiffin Bill: ৳${monthlySummary.tiffinAmt}\nNight Bill: ৳${monthlySummary.nightAmt}\nOther: ৳${monthlySummary.other}\n---------------------------\n*Total: ৳${Math.round(monthlySummary.grandTotal)}*\n\n_Generated by My Overtime App_`;
                  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
                }
              } catch (err) {
                console.error(err);
              }
            }}
            className="btn-sm"
            style={{ background: "rgba(37, 211, 102, 0.15)", color: "#25D366", border: "1px solid #25D366", padding: "7px 10px", borderRadius: "8px", fontSize: "0.75rem", display: "flex", gap: "4px", alignItems: "center" }}
          >
            <i className="ri-whatsapp-line"></i> SHARE
          </button>
        </div>
      </div>

      <div style={{ marginBottom: "15px" }}>
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          style={{ width: "100%", padding: "12px", background: "#111", border: "1px solid #333", color: "#fff", borderRadius: "8px", fontSize: "0.95rem" }}
        >
          {monthOptions.map((m) => (
            <option key={m} value={m}>{getMonthLabel(m)}</option>
          ))}
          <option value="all">{t("সব মাসের তথ্য (All Time)", "All Time")}</option>
        </select>
      </div>

      {selectedMonth !== "all" && (
        <div id="monthly-summary-card" className="glass-card" style={{ marginBottom: "15px", background: "rgba(0,243,255,0.04)", border: "1px solid rgba(0,243,255,0.2)" }}>
          <div style={{ color: "var(--primary)", fontWeight: "bold", marginBottom: "12px", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px" }}>
            <i className="ri-bar-chart-2-line"></i> {getMonthLabel(selectedMonth)} {t("সারসংক্ষেপ", "Summary")}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" }}>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#888" }}>{t("OT ঘণ্টা", "OT Hours")}</div>
              <div style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#fff" }}>{fd(monthlySummary.totalHrs.toFixed(1))}h</div>
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#888" }}>{t("OT আয়", "OT Earnings")}</div>
              <div style={{ fontSize: "1.2rem", fontWeight: "bold", color: "var(--primary)" }}>৳{fd(Math.round(monthlySummary.otEarnings))}</div>
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#888" }}>{t("টিফিন বিল", "Tiffin Bill")}</div>
              <div style={{ fontSize: "1.1rem", fontWeight: "bold", color: "#ffd500" }}>৳{fd(monthlySummary.tiffinAmt)}</div>
            </div>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#888" }}>{t("নাইট বিল", "Night Bill")}</div>
              <div style={{ fontSize: "1.1rem", fontWeight: "bold", color: "#a855f7" }}>৳{fd(monthlySummary.nightAmt)}</div>
            </div>
          </div>
          <div style={{ borderTop: "1px solid #222", paddingTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "0.82rem", color: "#aaa" }}>
              {monthlySummary.deductions > 0
                ? t(`নিট প্রাপ্য (কর্তন -৳${fd(Math.round(monthlySummary.deductions))}):`, `Net Take-Home (Ded. -৳${Math.round(monthlySummary.deductions)}):`)
                : t("গ্রস + বোনাস + OT + অন্যান্য:", "Gross + Bonus + OT + Other:")}
            </span>
            <span style={{ fontSize: "1.5rem", fontWeight: "800", color: "#00f3ff", fontFamily: "'Courier New', monospace" }}>
              ৳{fd(Math.round(monthlySummary.grandTotal))}
            </span>
          </div>
        </div>
      )}

      <div className="history-list">
        {filteredEntries.length === 0 ? (
          <div style={{ textAlign: "center", color: "#666", padding: "30px" }}>{t("কোনো রেকর্ড পাওয়া যায়নি।", "No records found.")}</div>
        ) : (
          filteredEntries.map((e) => {
            const d = parseLocalDate(e.date);
            const calc = calculateEntry(e, settings);
            const amt = Math.round(calc.total);
            const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
            const isWork = e.type === "work" || !e.type;
            const isDed = e.type === "advance" || e.type === "deduction";

            return (
              <div
                key={e.id}
                className="glass-card-sm"
                style={{
                  display: "flex", alignItems: "center", padding: "15px", marginBottom: "10px",
                  background: "linear-gradient(135deg, rgba(20,20,20,0.95), rgba(10,10,10,0.98))",
                  borderLeft: `4px solid ${isDed ? "#ff5555" : isWork ? "var(--secondary)" : "#ffd500"}`,
                  borderRadius: "12px",
                }}
              >
                <div style={{ background: "rgba(255,255,255,0.05)", padding: "8px 12px", borderRadius: "10px", textAlign: "center", marginRight: "15px", minWidth: "55px" }}>
                  <div style={{ fontSize: "1.4rem", fontWeight: "bold", color: "#fff", lineHeight: 1 }}>
                    {String(d.getDate()).padStart(2, "0")}
                  </div>
                  <div style={{ fontSize: "0.7rem", color: "var(--secondary)", textTransform: "uppercase" }}>
                    {d.toLocaleDateString("en-US", { month: "short" })}
                  </div>
                </div>

                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "5px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "0.75rem", color: "#888", textTransform: "uppercase" }}>{dayName}</span>
                    {isWork && calc.holiday && <span className="badge" style={{ background: "rgba(255,60,60,0.18)", color: "#ff6b6b", padding: "2px 7px", borderRadius: "10px", fontSize: "0.62rem" }}>{calc.multiplier}x</span>}
                    {isWork && e.tiffin && <span className="badge" style={{ background: "rgba(0,243,255,0.15)", color: "var(--secondary)", padding: "2px 7px", borderRadius: "10px", fontSize: "0.65rem" }}>Tiffin</span>}
                    {isWork && e.night && <span className="badge" style={{ background: "rgba(189,0,255,0.15)", color: "#bd00ff", padding: "2px 7px", borderRadius: "10px", fontSize: "0.65rem" }}>Night</span>}
                    {isWork && parseFloat(e.friday) > 0 && <span className="badge" style={{ background: "rgba(255,56,133,0.15)", color: "#ff3885", padding: "2px 7px", borderRadius: "10px", fontSize: "0.65rem" }}>Fri</span>}
                  </div>
                  <div style={{ fontSize: "1rem", fontWeight: "bold", color: "#fff" }}>
                    {isWork ? `${fd(e.ot || 0)} hrs OT` : String(e.type || "").toUpperCase()}
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                  <div style={{ fontSize: "1.2rem", fontWeight: "800", color: isDed ? "#ff6b6b" : "var(--primary)", fontFamily: "'Courier New', monospace" }}>
                    {isDed ? `-৳${fd(Math.abs(amt))}` : `৳${fd(amt)}`}
                  </div>
                  <div style={{ display: "flex", gap: "6px", marginTop: "5px" }}>
                    <button
                      aria-label={t("সম্পাদনা", "Edit")}
                      title={t("সম্পাদনা করুন", "Edit entry")}
                      onClick={() => {
                        setEditingEntry(e);
                        if (setActiveTab) setActiveTab("add");
                      }}
                      style={{ background: "rgba(0,243,255,0.14)", border: "none", color: "var(--primary)", padding: "5px 8px", borderRadius: "5px", cursor: "pointer", fontSize: "0.8rem" }}
                    >
                      <i className="ri-edit-line"></i>
                    </button>
                    <button
                      aria-label={t("মুছুন", "Delete")}
                      title={t("মুছে ফেলুন", "Delete entry")}
                      onClick={async () => {
                        const ok = await showDialog({ title: t("এন্ট্রি মুছুন", "Delete Entry"), message: t("আপনি কি এই এন্ট্রিটি মুছে ফেলতে চান?", "Are you sure you want to delete this entry?"), type: "danger" });
                        if (ok) deleteEntry(e.id);
                      }}
                      style={{ background: "rgba(255,56,56,0.15)", border: "none", color: "#ff3838", padding: "5px 8px", borderRadius: "5px", cursor: "pointer", fontSize: "0.8rem" }}
                    >
                      <i className="ri-delete-bin-line"></i>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
