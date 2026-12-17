"use client";

import { useState, useEffect, useMemo } from "react";
import { useAppContext } from "../AppContext";
import { generatePaySlipHTML } from "./PaySlip";
import BanglaCalendarView from "./BanglaCalendarView";
import LaborToolkit from "./LaborToolkit";
import SlipVerifier from "./SlipVerifier";
import {
  BN_MONTHS,
  getBanglaDate,
  getUpcomingHolidays,
  toBnDigits,
} from "../lib/pay.mjs";

export default function Utilities({ onBack }) {
  const { entries, settings, lang, t, showDialog } = useAppContext();
  const [bnDate, setBnDate] = useState("--");
  const [bnSeason, setBnSeason] = useState("--");
  const [engDate, setEngDate] = useState("--");
  const [showFullCalendar, setShowFullCalendar] = useState(false);
  const [previewSlip, setPreviewSlip] = useState(null);

  useEffect(() => {
    let active = true;
    const today = new Date();
    const bn = getBanglaDate(today);
    const bnSeasons = ["গ্রীষ্ম", "বর্ষা", "শরৎ", "হেমন্ত", "শীত", "বসন্ত"];
    const bnSeasonIndex = Math.floor(bn.monthIndex / 2);

    Promise.resolve().then(() => {
      if (!active) return;
      setBnDate(`${toBnDigits(bn.day)} ${BN_MONTHS[bn.monthIndex]}, ${toBnDigits(bn.year)}`);
      setBnSeason(bnSeasons[bnSeasonIndex] + "কাল");
      setEngDate(today.toDateString());
    });

    return () => { active = false; };
  }, []);

  const lifetimeHistory = useMemo(() => {
    const groups = {};
    entries.forEach((e) => {
      if (!e.date) return;
      const [y, m, d] = e.date.split("-").map(Number);
      const dateObj = new Date(y, m - 1, d);
      const key = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}`;
      if (!groups[key]) groups[key] = { year: dateObj.getFullYear(), monthIndex: dateObj.getMonth(), entries: [] };
      groups[key].entries.push(e);
    });
    return Object.keys(groups).sort().reverse().map((key) => groups[key]);
  }, [entries]);

  const upcomingHolidays = useMemo(() => getUpcomingHolidays(new Date(), 5), []);

  const getRamadanCountdown = () => {
    const today = new Date();
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const ramadanDate = new Date(2027, 1, 7);
    const diff = Math.ceil((ramadanDate - todayMidnight) / 86400000);
    return diff > 0 ? diff : 0;
  };

  const otData = useMemo(() => {
    const today = new Date();
    const data = [];
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      let totalOT = 0;
      entries.forEach((e) => {
        if (!e.date || (e.type && e.type !== "work")) return;
        const [ey, em] = e.date.split("-").map(Number);
        if (ey === year && em - 1 === month) totalOT += parseFloat(e.ot) || 0;
      });
      data.push({ label: monthNames[month], value: totalOT, year });
    }
    return data;
  }, [entries]);

  const maxOT = Math.max(...otData.map((d) => d.value), 10);

  return (
    <section className="view active animate-fade-in" style={{ paddingBottom: "100px" }}>
      <div className="page-title">{t("তথ্য কেন্দ্র", "INFO CENTER")}</div>

      {/* Bangla Calendar View */}
      <div className="glass-card util-card">
        <div className="card-title"><i className="ri-calendar-fill"></i> {t("বাংলা ক্যালেন্ডার", "Bangla Calendar")}</div>
        <h2>{bnDate}</h2>
        <p className="season">{bnSeason}</p>
        <div className="eng-date">{engDate}</div>
        {!showFullCalendar && (
          <div style={{ marginTop: "20px" }}>
            <button
              onClick={() => setShowFullCalendar(true)}
              style={{
                width: "100%", background: "linear-gradient(135deg, var(--primary), #ffa500)",
                border: "none", padding: "12px", borderRadius: "12px", color: "#000",
                fontWeight: 800, fontSize: "0.9rem", cursor: "pointer",
              }}
            >
              <i className="ri-calendar-todo-line"></i> {t("সম্পূর্ণ ক্যালেন্ডার", "Full Calendar")}
            </button>
          </div>
        )}
        {showFullCalendar && <BanglaCalendarView onClose={() => setShowFullCalendar(false)} />}
      </div>

      {/* Upcoming Holidays (Single Source from pay.mjs, dynamic year!) */}
      <div className="glass-card util-card">
        <div className="card-title"><i className="ri-calendar-event-line"></i> {t("আসন্ন সরকারি ছুটিসমূহ (২০২৬–২০২৭)", "Upcoming Holidays (2026–2027)")}</div>
        <div className="holiday-list" style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "10px" }}>
          {upcomingHolidays.map((h) => (
            <div key={h.key} className="glass-card-sm" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px", marginBottom: 0 }}>
              <div style={{ textAlign: "left" }}>
                <div style={{ color: "#fff", fontWeight: "bold", fontSize: "0.9rem" }}>{lang === "en" ? h.engName : h.bnName}</div>
                <div style={{ fontSize: "0.75rem", color: "#aaa" }}>{h.dateStr} ({h.year})</div>
              </div>
              <span style={{
                background: h.diff === 0 ? "rgba(220,53,69,0.15)" : "rgba(0,243,255,0.08)",
                color: h.diff === 0 ? "#ff4444" : "var(--primary)",
                border: h.diff === 0 ? "1px solid #ff4444" : "1px solid rgba(0,243,255,0.2)",
                padding: "4px 10px", borderRadius: "12px", fontSize: "0.75rem", fontWeight: "bold", whiteSpace: "nowrap",
              }}>
                {h.diff === 0 ? t("আজ", "Today") : t(`${h.diff} দিন বাকি`, `${h.diff}d left`)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Ramadan Countdown */}
      <div className="glass-card util-card" style={{ background: "linear-gradient(135deg, rgba(15, 9, 38, 0.6) 0%, rgba(33, 18, 79, 0.4) 100%)", border: "1px solid rgba(112, 0, 255, 0.25)" }}>
        <div className="card-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span><i className="ri-moon-clear-line"></i> {t("রমজান ২০২৭ (১৪৪৮ হিজরি)", "Ramadan 2027 (1448 AH)")}</span>
        </div>
        <p style={{ fontSize: "0.78rem", color: "#ccc", marginTop: "6px" }}>
          {t("সম্ভাব্য তারিখ: ৭ ফেব্রুয়ারি ২০২৭ (চাঁদ দেখার ওপর নির্ভরশীল)", "Expected start: Feb 7, 2027 (moon sighting)")}
        </p>
        <div style={{ marginTop: "10px", padding: "10px", background: "rgba(0,0,0,0.3)", borderRadius: "8px", fontSize: "0.82rem", color: "#fff" }}>
          {t("রমজান শুরু হতে আর ", "Starts in ")}<b style={{ color: "var(--primary)" }}>{getRamadanCountdown()}</b>{t(" দিন বাকি", " days")}
        </div>
      </div>

      {/* Pay Slip Mismatch Checker */}
      <SlipVerifier />

      {/* Labor Law Toolkit (EL, Maternity, Festival Bonus, Final Settlement) */}
      <LaborToolkit />

      {/* 6-Month OT Trend SVG */}
      <div className="glass-card util-card">
        <div className="card-title"><i className="ri-bar-chart-box-line"></i> {t("৬ মাসের ওভারটাইম ট্রেন্ড", "6-Month OT Trend")}</div>
        <div style={{ marginTop: "15px" }}>
          <svg viewBox="0 0 400 180" width="100%" height="100%">
            <line x1="40" y1="20" x2="380" y2="20" stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
            <line x1="40" y1="80" x2="380" y2="80" stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
            <line x1="40" y1="140" x2="380" y2="140" stroke="rgba(255,255,255,0.12)" />
            <text x="30" y="25" fill="#aaa" fontSize="10" textAnchor="end">{Math.round(maxOT)}h</text>
            <text x="30" y="85" fill="#aaa" fontSize="10" textAnchor="end">{Math.round(maxOT / 2)}h</text>
            <text x="30" y="145" fill="#aaa" fontSize="10" textAnchor="end">0h</text>
            {otData.map((d, index) => {
              const x = 55 + index * 55;
              const barHeight = (d.value / maxOT) * 120;
              const y = 140 - barHeight;
              return (
                <g key={index}>
                  {d.value > 0 && (
                    <text x={x + 15} y={y - 6} fill="var(--primary)" fontSize="10" fontWeight="bold" textAnchor="middle">
                      {d.value.toFixed(1)}h
                    </text>
                  )}
                  <rect x={x} y={y} width="30" height={Math.max(barHeight, 2)} rx="4" fill={d.value > 0 ? "url(#barGradient)" : "rgba(255,255,255,0.08)"} />
                  <text x={x + 15} y="158" fill="#fff" fontSize="10" textAnchor="middle" fontWeight="600">{d.label}</text>
                  <text x={x + 15} y="170" fill="#777" fontSize="8" textAnchor="middle">{d.year}</text>
                </g>
              );
            })}
            <defs>
              <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" />
                <stop offset="100%" stopColor="#bd00ff" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      {/* Helpline Grid (includes DIFE 16357!) */}
      <div className="glass-card util-card">
        <div className="card-title"><i className="ri-heart-pulse-line"></i> {t("শ্রমিক সেবা ও জরুরি হেল্পলাইন", "Worker Helplines")}</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginTop: "10px" }}>
          <a href="tel:16357" className="glass-card-sm" style={{ gridColumn: "span 2", textDecoration: "none", display: "flex", flexDirection: "column", gap: "3px", marginBottom: 0, borderLeftColor: "#4ade80" }}>
            <span style={{ fontSize: "1.3rem", fontWeight: "bold", color: "#4ade80" }}>১৬৩৫৭ (16357)</span>
            <span style={{ fontSize: "0.75rem", color: "#ddd" }}>{t("কলকারখানা ও প্রতিষ্ঠান পরিদর্শন অধিদপ্তর (DIFE শ্রমিক হেল্পলাইন)", "DIFE Official Worker Helpline (Labour Complaint)")}</span>
          </a>
          <a href="tel:999" className="glass-card-sm" style={{ textDecoration: "none", display: "flex", flexDirection: "column", gap: "4px", marginBottom: 0 }}>
            <span style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#ff4444" }}>৯৯৯</span>
            <span style={{ fontSize: "0.7rem", color: "#aaa" }}>{t("জাতীয় জরুরি সেবা", "National Emergency")}</span>
          </a>
          <a href="tel:16108" className="glass-card-sm" style={{ textDecoration: "none", display: "flex", flexDirection: "column", gap: "4px", marginBottom: 0 }}>
            <span style={{ fontSize: "1.2rem", fontWeight: "bold", color: "var(--primary)" }}>১৬১০৮</span>
            <span style={{ fontSize: "0.7rem", color: "#aaa" }}>BGMEA Helpline</span>
          </a>
          <a href="tel:109" className="glass-card-sm" style={{ textDecoration: "none", display: "flex", flexDirection: "column", gap: "4px", marginBottom: 0 }}>
            <span style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#bd00ff" }}>১০৯</span>
            <span style={{ fontSize: "0.7rem", color: "#aaa" }}>{t("নারী ও শিশু সহায়তা", "Women & Child Help")}</span>
          </a>
          <a href="tel:333" className="glass-card-sm" style={{ textDecoration: "none", display: "flex", flexDirection: "column", gap: "4px", marginBottom: 0 }}>
            <span style={{ fontSize: "1.2rem", fontWeight: "bold", color: "#ffd500" }}>৩৩৩</span>
            <span style={{ fontSize: "0.7rem", color: "#aaa" }}>{t("সরকারি তথ্য সেবা", "Govt. Info Service")}</span>
          </a>
        </div>
      </div>

      {/* Lifetime History & Pay Slip Generator */}
      <div className="glass-card util-card" style={{ marginTop: "20px" }}>
        <div className="card-title"><i className="ri-history-line"></i> {t("লাইফটাইম হিস্ট্রি ও পে-স্লিপ", "Lifetime History & Pay Slip")}</div>
        <div className="history-list">
          {lifetimeHistory.length === 0 ? (
            <div style={{ textAlign: "center", color: "#666", padding: "10px" }}>{t("এখনো কোনো হিস্ট্রি নেই।", "No history available yet.")}</div>
          ) : (
            lifetimeHistory.map((group) => {
              const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
              let totalHrs = 0;
              group.entries.forEach((e) => {
                if (e.type === "work" || !e.type) totalHrs += parseFloat(e.ot) || 0;
              });
              return (
                <div key={`${group.year}-${group.monthIndex}`} className="glass-card-sm" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", padding: "15px" }}>
                  <div style={{ textAlign: "left" }}>
                    <div style={{ color: "var(--primary)", fontSize: "1.05rem", fontWeight: "bold" }}>{monthNames[group.monthIndex]} {group.year}</div>
                    <div style={{ fontSize: "0.8rem", color: "#888" }}>OT: <span style={{ color: "#fff" }}>{totalHrs.toFixed(1)} hrs</span></div>
                  </div>
                  <button
                    className="btn-sm"
                    onClick={() => {
                      const html = generatePaySlipHTML(group, entries, settings);
                      setPreviewSlip({
                        title: `${monthNames[group.monthIndex]} ${group.year}`,
                        fileName: `MyOvertime-PaySlip-${group.year}-${String(group.monthIndex + 1).padStart(2, "0")}.html`,
                        html,
                      });
                    }}
                    style={{ fontSize: "0.72rem", padding: "6px 12px", background: "rgba(255,213,0,0.1)", border: "1px solid #ffd500", color: "#ffd500", borderRadius: "6px", cursor: "pointer" }}
                  >
                    <i className="ri-file-text-line"></i> PAY SLIP
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Play Store Non-Government & Draft Gazette Disclaimer */}
      <div className="glass-card" style={{ padding: "12px 14px", marginTop: "14px", background: "rgba(255,213,0,0.05)", border: "1px solid rgba(255,213,0,0.22)", fontSize: "0.72rem", color: "#ccc", lineHeight: 1.55 }}>
        <b style={{ color: "#ffd500" }}><i className="ri-information-line"></i> {t("জরুরি ডিসক্লেইমার:", "Important Disclaimer:")}</b>{" "}
        {t(
          "My Overtime BD কোনো সরকারি অ্যাপ নয় এবং কোনো সরকারি দপ্তরের প্রতিনিধিত্ব করে না। ২০২৬ সালের হিসাব ১২ ডিসেম্বর ২০২৬-এর খসড়া মজুরি গেজেটের তথ্যের ওপর ভিত্তি করে তৈরি ব্যক্তিগত সহায়ক টুল। চূড়ান্ত গেজেট ও ফ্যাক্টরির পে-স্লিপ যাচাই করুন।",
          "My Overtime BD is NOT a government app and does not represent any government entity. 2026 figures are reference estimates based on the Dec 12, 2026 draft RMG gazette. Always verify against the final gazette and your factory pay slip."
        )}
      </div>

      <div style={{ marginTop: "20px", textAlign: "center" }}>
        <button className="btn-sm" onClick={onBack}>{t("হোমে ফিরে যান", "BACK TO HOME")}</button>
      </div>

      {/* In-App Pay Slip Modal (works reliably inside Capacitor Android WebView & browsers) */}
      {previewSlip && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 9999,
          background: "#05070e",
          display: "flex", flexDirection: "column",
          paddingTop: "env(safe-area-inset-top, 0px)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}>
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px",
            padding: "10px 12px", background: "#0c1320", borderBottom: "1px solid rgba(0,243,255,0.22)",
          }}>
            <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "#fff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {t("পে-স্লিপ", "Pay Slip")} · {previewSlip.title}
            </div>
            <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const blob = new Blob([previewSlip.html], { type: "text/html;charset=utf-8" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = previewSlip.fileName;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  } catch {
                    await showDialog({ title: t("সমস্যা হয়েছে", "Error"), message: t("ফাইল সেভ করা যায়নি।", "Could not download pay slip."), type: "info" });
                  }
                }}
                style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #0ea5e9", background: "rgba(14,165,233,0.16)", color: "#7dd3fc", fontSize: "0.72rem", fontWeight: 700, cursor: "pointer" }}
              >
                <i className="ri-download-line"></i> {t("সেভ", "Save")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const frame = document.getElementById("myot-payslip-frame");
                  if (frame?.contentWindow) {
                    try {
                      frame.contentWindow.focus();
                      frame.contentWindow.print();
                    } catch {
                      showDialog({ title: t("প্রিন্ট", "Print"), message: t("ফোনে Print না খুললে 'সেভ' বাটনে চাপ দিয়ে ব্রাউজারে খুলে PDF করুন।", "If print isn't available here, tap Save and open the file in a browser to print/PDF."), type: "info" });
                    }
                  }
                }}
                style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #ffd500", background: "rgba(255,213,0,0.16)", color: "#ffd500", fontSize: "0.72rem", fontWeight: 700, cursor: "pointer" }}
              >
                <i className="ri-printer-line"></i> PDF
              </button>
              <button
                type="button"
                onClick={() => setPreviewSlip(null)}
                style={{ padding: "6px 10px", borderRadius: "6px", border: "1px solid #555", background: "rgba(255,255,255,0.08)", color: "#fff", fontSize: "0.72rem", fontWeight: 700, cursor: "pointer" }}
              >
                {t("বন্ধ", "Close")}
              </button>
            </div>
          </div>
          <iframe
            id="myot-payslip-frame"
            title={`Pay Slip ${previewSlip.title}`}
            srcDoc={previewSlip.html.replace("</head>", "<style>.premium-toolbar{display:none!important}.page{margin:12px auto!important}</style></head>")}
            sandbox="allow-scripts allow-modals allow-same-origin"
            style={{ flex: 1, width: "100%", border: 0, background: "#fff" }}
          />
        </div>
      )}
    </section>
  );
}
