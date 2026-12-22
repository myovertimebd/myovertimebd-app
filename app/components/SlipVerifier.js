"use client";

import { useState } from "react";
import { useAppContext } from "../AppContext";
import { calculateMonth, comparePaySlip, formatDigits } from "../lib/pay.mjs";

export default function SlipVerifier() {
  const { entries, settings, t } = useAppContext();
  const useBn = Boolean(settings.bnDigits);
  const fd = (v) => formatDigits(v, useBn);

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const summary = calculateMonth(entries, settings, currentMonthKey);
  const expected = Math.round(summary.grandTotal);

  const [actualInput, setActualInput] = useState("");
  const actualNum = Number(actualInput);
  const hasVal = actualInput !== "" && Number.isFinite(actualNum) && actualNum >= 0;
  const cmp = hasVal ? comparePaySlip({ expectedNet: expected, actualSlip: actualNum }) : null;

  return (
    <div className="glass-card util-card" style={{ textAlign: "left" }}>
      <div className="card-title">
        <i className="ri-scales-3-line"></i> {t("পে-স্লিপ মিসম্যাচ চেকার", "Pay Slip Mismatch Checker")}
      </div>
      <div style={{ fontSize: "0.78rem", color: "#ccc", margin: "8px 0 10px" }}>
        {t("চলতি মাসে অ্যাপের হিসাব (অগ্রিম/কর্তন বাদে):", "App's Net Take-Home this month:")}{" "}
        <b style={{ color: "var(--primary)" }}>৳{fd(expected.toLocaleString())}</b>
        {summary.deductions > 0 && (
          <span style={{ color: "#fda4af" }}> ({t("কর্তন", "Ded.")} -৳{fd(Math.round(summary.deductions))})</span>
        )}
      </div>

      <label htmlFor="slip-actual-amount" style={{ fontSize: "0.72rem", color: "#aaa" }}>
        {t("ফ্যাক্টরির পে-স্লিপে যত টাকা দিয়েছে (৳)", "Amount shown on factory pay slip (৳)")}
      </label>
      <input
        id="slip-actual-amount"
        type="number"
        min="0"
        placeholder={String(expected)}
        value={actualInput}
        onChange={(e) => setActualInput(e.target.value)}
        style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", marginTop: "5px", fontSize: "0.95rem" }}
      />

      {cmp && (
        <div
          style={{
            marginTop: "12px",
            padding: "12px",
            borderRadius: "10px",
            background: cmp.status === "match" ? "rgba(74,222,128,0.12)" : cmp.status === "short" ? "rgba(255,56,56,0.12)" : "rgba(255,213,0,0.12)",
            border: `1px solid ${cmp.status === "match" ? "#4ade80" : cmp.status === "short" ? "#ff5555" : "#ffd500"}`,
            fontSize: "0.82rem",
          }}
        >
          {cmp.status === "match" && (
            <div style={{ color: "#4ade80", fontWeight: 800 }}>
              ✓ {t("একদম মিলছে! কোনো কম/বেশি নেই।", "Exact match! No discrepancy found.")}
            </div>
          )}
          {cmp.status === "extra" && (
            <div style={{ color: "#ffd500", fontWeight: 800 }}>
              +{t(`৳${fd(cmp.diff.toLocaleString())} বেশি দিয়েছে।`, `৳${cmp.diff.toLocaleString()} extra paid.`)}
            </div>
          )}
          {cmp.status === "short" && (
            <div>
              <div style={{ color: "#ff6b6b", fontWeight: 800, marginBottom: "6px" }}>
                ⚠ {t(`সাবধান! ৳${fd(Math.abs(cmp.diff).toLocaleString())} কম দিয়েছে।`, `Short by ৳${Math.abs(cmp.diff).toLocaleString()}!`)}
              </div>
              <a
                href="tel:16357"
                style={{
                  display: "inline-flex", alignItems: "center", gap: "6px",
                  background: "#dc2626", color: "#fff", textDecoration: "none",
                  padding: "6px 12px", borderRadius: "8px", fontSize: "0.75rem", fontWeight: 700,
                }}
              >
                <i className="ri-phone-fill"></i> {t("DIFE হেল্পলাইন ১৬৩৫৭-এ কল করুন", "Call DIFE Helpline 16357")}
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
