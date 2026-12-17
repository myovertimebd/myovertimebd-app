"use client";

import { useState } from "react";
import { useAppContext } from "../AppContext";
import { formatDigits } from "../lib/pay.mjs";
import {
  calculateEarnedLeave,
  calculateFestivalBonus,
  calculateFinalSettlement,
  calculateMaternityLeave,
} from "../lib/salary-calculator.mjs";

export default function LaborToolkit() {
  const { settings, t } = useAppContext();
  const useBn = Boolean(settings.bnDigits);
  const fd = (v) => formatDigits(v, useBn);

  const [tab, setTab] = useState("el");
  const [elWorkDays, setElWorkDays] = useState("270");
  const [edd, setEdd] = useState("");
  const [bonusMonths, setBonusMonths] = useState("12");
  const [bonusCustomPct, setBonusCustomPct] = useState("");
  const [fsMode, setFsMode] = useState("resign");
  const [fsYears, setFsYears] = useState("5");
  const [fsElDays, setFsElDays] = useState("12");
  const [fsPending, setFsPending] = useState("0");

  const gross = Number(settings.gross) || 17000;
  const basic = Number(settings.basic) || 9180;

  const elRes = calculateEarnedLeave({ workDays: Number(elWorkDays) || 0, gross });
  const matRes = calculateMaternityLeave({ gross, expectedDeliveryDate: edd });
  const bonRes = calculateFestivalBonus({
    basic,
    serviceMonths: Number(bonusMonths) || 0,
    customPct: bonusCustomPct === "" ? null : Number(bonusCustomPct),
  });
  const fsRes = calculateFinalSettlement({
    basic,
    gross,
    yearsOfService: Number(fsYears) || 0,
    remainingElDays: Number(fsElDays) || 0,
    pendingSalary: Number(fsPending) || 0,
    mode: fsMode,
  });

  const tabs = [
    { id: "el", label: t("অর্জিত ছুটি", "EL") },
    { id: "mat", label: t("মাতৃত্বকালীন", "Maternity") },
    { id: "bonus", label: t("ঈদ বোনাস", "Bonus") },
    { id: "fs", label: t("সেটেলমেন্ট", "Settlement") },
  ];

  const inputStyle = {
    width: "100%",
    padding: "9px 11px",
    borderRadius: "8px",
    fontSize: "0.88rem",
    marginTop: "4px",
  };

  return (
    <div className="glass-card util-card" style={{ textAlign: "left" }}>
      <div className="card-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span><i className="ri-calculator-line"></i> {t("শ্রম আইন হিসাব টুলকিট", "Labor Law Toolkit")}</span>
        <span style={{ fontSize: "0.62rem", color: "#9eeeff", fontWeight: 700 }}>
          {t("অফলাইন", "Offline")}
        </span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "5px", margin: "12px 0 14px" }}>
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            style={{
              padding: "7px 4px",
              borderRadius: "8px",
              border: tab === item.id ? "1px solid var(--primary)" : "1px solid rgba(255,255,255,0.1)",
              background: tab === item.id ? "rgba(0,243,255,0.14)" : "rgba(255,255,255,0.03)",
              color: tab === item.id ? "var(--primary)" : "#ccc",
              fontSize: "0.68rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "el" && (
        <div style={{ fontSize: "0.82rem" }}>
          <label style={{ color: "#aaa", fontSize: "0.74rem" }}>{t("বছরে মোট উপস্থিত কর্মদিবস (Work Days)", "Total Days Worked")}</label>
          <input type="number" min="0" value={elWorkDays} onChange={(e) => setElWorkDays(e.target.value)} style={inputStyle} />
          <div style={{ marginTop: "12px", background: "rgba(0,243,255,0.07)", border: "1px solid rgba(0,243,255,0.22)", borderRadius: "10px", padding: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
              <span>{t("অর্জিত ছুটি (÷ ১৮):", "Earned Days (÷ 18):")}</span>
              <b style={{ color: "var(--primary)" }}>{fd(elRes.earnedDays)} {t("দিন", "days")}</b>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{t("নগদায়ন মূল্য (Gross ÷ ৩০):", "Encashment (Gross ÷ 30):")}</span>
              <b style={{ color: "#ffd500" }}>৳{fd(elRes.encashmentAmount.toLocaleString())}</b>
            </div>
          </div>
          <p style={{ fontSize: "0.66rem", color: "#888", marginTop: "8px" }}>
            {t("বাংলাদেশ শ্রম আইন ধারা ১১৭ অনুযায়ী প্রতি ১৮ কর্মদিবসে ১ দিন। বর্তমান গ্রস: ৳" + gross, "Ref: BD Labour Act Sec 117 (1 day per 18 work days). Current gross: ৳" + gross)}
          </p>
        </div>
      )}

      {tab === "mat" && (
        <div style={{ fontSize: "0.82rem" }}>
          <label style={{ color: "#aaa", fontSize: "0.74rem" }}>{t("সম্ভাব্য ডেলিভারি তারিখ (ঐচ্ছিক)", "Expected Delivery Date (optional)")}</label>
          <input type="date" value={edd} onChange={(e) => setEdd(e.target.value)} style={inputStyle} />
          <div style={{ marginTop: "12px", background: "rgba(189,0,255,0.08)", border: "1px solid rgba(189,0,255,0.25)", borderRadius: "10px", padding: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
              <span>{t("মোট ছুটি:", "Total Leave:")}</span>
              <b style={{ color: "#e5a3ff" }}>{fd(matRes.totalDays)} {t("দিন (১৬ সপ্তাহ)", "days (16 weeks)")}</b>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
              <span>{t("আনুমানিক মোট ভাতা:", "Est. Total Benefit:")}</span>
              <b style={{ color: "#ffd500" }}>৳{fd(matRes.estimatedBenefit.toLocaleString())}</b>
            </div>
            {matRes.startDate && (
              <div style={{ fontSize: "0.72rem", color: "#ccc", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "6px", marginTop: "6px" }}>
                {t("ছুটি শুরু:", "Starts:")} <b>{matRes.startDate}</b> • {t("শেষ:", "Ends:")} <b>{matRes.endDate}</b>
              </div>
            )}
          </div>
          <p style={{ fontSize: "0.66rem", color: "#888", marginTop: "8px" }}>
            {t("বাংলাদেশ শ্রম আইন ধারা ৪৬ (প্রসবপূর্ব ৮ সপ্তাহ + প্রসবোত্তর ৮ সপ্তাহ)। HR-এর সাথে নিশ্চিত করুন।", "Ref: BD Labour Act Sec 46 (8 wks prenatal + 8 wks postnatal). Verify with HR.")}
          </p>
        </div>
      )}

      {tab === "bonus" && (
        <div style={{ fontSize: "0.82rem" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <div>
              <label style={{ color: "#aaa", fontSize: "0.72rem" }}>{t("চাকরির বয়স (মাস)", "Service (months)")}</label>
              <input type="number" min="0" value={bonusMonths} onChange={(e) => setBonusMonths(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={{ color: "#aaa", fontSize: "0.72rem" }}>{t("কাস্টম % (ঐচ্ছিক)", "Custom % (opt.)")}</label>
              <input type="number" min="0" placeholder={t("অটো", "Auto")} value={bonusCustomPct} onChange={(e) => setBonusCustomPct(e.target.value)} style={inputStyle} />
            </div>
          </div>
          <div style={{ marginTop: "12px", background: "rgba(255,213,0,0.08)", border: "1px solid rgba(255,213,0,0.28)", borderRadius: "10px", padding: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "5px" }}>
              <span>{t("প্রযোজ্য হার (Basic ৳" + basic + "):", "Rate (Basic ৳" + basic + "):")}</span>
              <b style={{ color: "#ffd500" }}>{fd(bonRes.pct)}%</b>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{t("ঈদ / উৎসব বোনাস:", "Festival Bonus:")}</span>
              <b style={{ color: "#4ade80", fontSize: "1.02rem" }}>৳{fd(bonRes.bonusAmount.toLocaleString())}</b>
            </div>
          </div>
        </div>
      )}

      {tab === "fs" && (
        <div style={{ fontSize: "0.82rem" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            <div>
              <label style={{ color: "#aaa", fontSize: "0.72rem" }}>{t("ধরন", "Type")}</label>
              <select value={fsMode} onChange={(e) => setFsMode(e.target.value)} style={inputStyle}>
                <option value="resign">{t("পদত্যাগ (Resign)", "Resignation")}</option>
                <option value="termination">{t("অব্যাহতি (Term.)", "Termination")}</option>
              </select>
            </div>
            <div>
              <label style={{ color: "#aaa", fontSize: "0.72rem" }}>{t("চাকরির বছর (পূর্ণ)", "Full Years")}</label>
              <input type="number" min="0" value={fsYears} onChange={(e) => setFsYears(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={{ color: "#aaa", fontSize: "0.72rem" }}>{t("বাকি EL (দিন)", "Remaining EL")}</label>
              <input type="number" min="0" value={fsElDays} onChange={(e) => setFsElDays(e.target.value)} style={inputStyle} />
            </div>
            <div>
              <label style={{ color: "#aaa", fontSize: "0.72rem" }}>{t("বকেয়া বেতন/OT (৳)", "Pending Pay (৳)")}</label>
              <input type="number" min="0" value={fsPending} onChange={(e) => setFsPending(e.target.value)} style={inputStyle} />
            </div>
          </div>
          <div style={{ marginTop: "12px", background: "rgba(74,222,128,0.08)", border: "1px solid rgba(74,222,128,0.28)", borderRadius: "10px", padding: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.76rem", marginBottom: "4px" }}>
              <span>{t(`সার্ভিস বেনিফিট (${fsRes.daysPerYear} দিন/বছর):`, `Service Benefit (${fsRes.daysPerYear}d/yr):`)}</span>
              <b>৳{fd(fsRes.serviceBenefit.toLocaleString())}</b>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.76rem", marginBottom: "6px" }}>
              <span>{t("EL নগদায়ন + বকেয়া:", "EL + Pending:")}</span>
              <b>৳{fd((fsRes.elEncashment + fsRes.pendingSalary).toLocaleString())}</b>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: "6px" }}>
              <span style={{ fontWeight: 700 }}>{t("মোট আনুমানিক প্রাপ্য:", "Est. Total:")}</span>
              <b style={{ color: "#4ade80", fontSize: "1.05rem" }}>৳{fd(fsRes.totalSettlement.toLocaleString())}</b>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
