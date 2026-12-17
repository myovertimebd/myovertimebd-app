"use client";

import { calculateEntry, escapeHtml, num, numberToWordsBn, numberToWordsEn, settingsForMonth } from "../lib/pay.mjs";

export function generatePaySlipHTML(group, entries, settings) {
  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const monthName = monthNames[group.monthIndex];
  const year = group.year;

  const monthKey = `${year}-${String(group.monthIndex + 1).padStart(2, "0")}`;
  const s = settingsForMonth(settings, monthKey);
  const hourlyRate = num(s.hourlyRate);
  const gross      = num(s.gross);
  const bonus      = num(s.bonus);
  const basic      = num(s.basic);
  const house      = num(s.house);
  const isNew      = s.salaryStructure === "rmg-2026";
  const isConsolidated = isNew && gross === 13505 && num(s.house) === 0;
  const medical    = isConsolidated ? 0 : (isNew ? (num(s.medical) || 1000) : num(s.medical));
  const transport  = isConsolidated ? 0 : (isNew ? (num(s.transport) || 730) : num(s.transport));
  const food       = isConsolidated ? 0 : (isNew ? (num(s.food) || 1500) : num(s.food));
  const nameRaw    = String(settings.name || "Employee");
  const floorRaw   = String(settings.floor || "—");
  const name       = escapeHtml(nameRaw);
  const floor      = escapeHtml(floorRaw);

  const monthEntries = entries
    .filter((e) => e.date && e.date.startsWith(monthKey))
    .sort((a, b) => new Date(a.date + "T00:00") - new Date(b.date + "T00:00"));

  let totalOtHrs = 0, totalOtEarnings = 0, totalTiffin = 0, totalNight = 0, totalFriday = 0;
  let workDays = 0;
  let otherEarnings = 0;
  let totalDeductions = 0;
  const otRows = [];
  const otherRows = [];

  monthEntries.forEach((e) => {
    const d = new Date(e.date + "T00:00:00");
    const dateStr = `${String(d.getDate()).padStart(2, "0")} ${monthNames[d.getMonth()].slice(0, 3)}`;
    const dayStr = d.toLocaleDateString("en-US", { weekday: "short" });
    const calc = calculateEntry(e, settings);
    const isHoliday = !!calc.holiday;
    const holidayMultiplier = calc.multiplier;

    if (e.type === "work" || !e.type) {
      const ot = calc.ot, earn = calc.otPay, tiff = calc.tiffin, ngt = calc.night, fri = calc.friday;
      totalOtHrs += ot;
      totalOtEarnings += earn;
      totalTiffin += tiff;
      totalNight += ngt;
      totalFriday += fri;
      workDays++;

      otRows.push(`
        <tr>
          <td>
            ${dateStr} <span class="day-badge">${dayStr}</span>
            ${isHoliday ? `<span class="holiday-pill">${escapeHtml(calc.holiday)}</span>` : ""}
          </td>
          <td class="center">${ot.toFixed(1)}${isHoliday ? ` <span class="mult">(${holidayMultiplier.toFixed(1)}x)</span>` : ""}</td>
          <td class="center">${tiff ? "✔" : ""}</td>
          <td class="center">${ngt ? "✔" : ""}</td>
          <td class="center">${fri ? "৳" + fri : ""}</td>
          <td class="amt">৳${Math.round(calc.total).toLocaleString()}</td>
        </tr>
      `);
    } else {
      const typeLabel = {
        leave: "Leave (Chuti)",
        "friday-off": "Friday Off",
        "eid-bonus": "Eid Bonus",
        "earned-leave": "Earned Leave",
        advance: "Advance (Deduction)",
        deduction: "Cut / Stamp Fee (Deduction)",
      }[e.type] || String(e.type).toUpperCase();

      const isDed = e.type === "advance" || e.type === "deduction";
      const amt = Math.abs(parseFloat(e.amount) || 0);
      if (isDed) totalDeductions += amt;
      else otherEarnings += amt;

      otherRows.push(`
        <tr>
          <td>${dateStr}<span class="day-badge">${dayStr}</span></td>
          <td colspan="4" style="color:${isDed ? "#dc2626" : "#9a6700"};font-weight:600">${escapeHtml(typeLabel)}</td>
          <td class="amt" style="color:${isDed ? "#dc2626" : "#9a6700"}">${amt ? (isDed ? "-৳" : "৳") + Math.round(amt).toLocaleString() : "—"}</td>
        </tr>
      `);
    }
  });

  const totalOtBlock = totalOtEarnings + totalTiffin + totalNight + totalFriday;
  const grandTotal = Math.max(0, gross + bonus + totalOtBlock + otherEarnings - totalDeductions);
  const wordsEn = escapeHtml(numberToWordsEn(grandTotal));
  const wordsBn = escapeHtml(numberToWordsBn(grandTotal));
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  const safeSummaryText = [
    `My Overtime Pay Slip - ${nameRaw}`,
    `Month: ${monthName} ${year}`,
    `Structure: ${isNew ? "RMG 2026 Draft Gazette" : "Gazette 2023"}`,
    `Gross Salary: ৳${gross.toLocaleString()}`,
    `Basic Salary: ৳${basic.toLocaleString()}`,
    `Attendance Bonus: ৳${bonus.toLocaleString()}`,
    `Work Days: ${workDays} days`,
    `OT Hours: ${totalOtHrs.toFixed(1)} hrs`,
    `OT Earnings: ৳${Math.round(totalOtEarnings).toLocaleString()}`,
    `Tiffin: ৳${totalTiffin.toLocaleString()} | Night: ৳${totalNight.toLocaleString()} | Friday: ৳${totalFriday.toLocaleString()}`,
    `Total Net Pay: ৳${Math.round(grandTotal).toLocaleString()}`,
    `In Words: ${numberToWordsEn(grandTotal)}`,
    `Generated by My Overtime Tracker.`,
  ].join("\n");

  const summaryJson = JSON.stringify(safeSummaryText).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>Pay Slip – ${name} – ${monthName} ${year}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      background: #f0f2f5;
      color: #111;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .premium-toolbar {
      background: #0d0d12; color: #fff; padding: 14px 32px;
      display: flex; justify-content: space-between; align-items: center;
      border-bottom: 1px solid #222; position: sticky; top: 0; z-index: 1000;
    }
    .toolbar-logo { font-weight: 800; color: #00f3ff; font-size: 1rem; display: flex; align-items: center; gap: 8px; }
    .toolbar-actions { display: flex; gap: 10px; }
    .toolbar-btn { font-size: 0.8rem; font-weight: 600; padding: 8px 16px; border-radius: 8px; cursor: pointer; border: none; }
    .btn-print { background: linear-gradient(135deg, #00f3ff, #0070f3); color: #000; }
    .btn-copy { background: #222; color: #fff; border: 1px solid #444; }
    .btn-close { background: #ff334b; color: #fff; }
    .page { max-width: 820px; margin: 24px auto; background: #fff; border-radius: 18px; overflow: hidden; box-shadow: 0 20px 60px rgba(0,0,0,0.14); }
    .top-bar { background: linear-gradient(135deg, #0a0a0f 0%, #1a0a2e 50%, #0a0a0f 100%); padding: 28px 34px; color: #fff; display: flex; justify-content: space-between; align-items: center; }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand-icon { width: 48px; height: 48px; background: linear-gradient(135deg, #00f3ff, #bd00ff); border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; }
    .brand-text h1 { font-size: 1.35rem; font-weight: 800; letter-spacing: 2px; }
    .brand-text p { font-size: 0.72rem; color: rgba(255,255,255,0.65); margin-top: 2px; }
    .slip-title { text-align: right; }
    .slip-title h2 { font-size: 1.7rem; font-weight: 800; letter-spacing: 2px; }
    .slip-title p { font-size: 0.78rem; color: rgba(255,255,255,0.7); margin-top: 3px; }
    .emp-bar { background: #f8f9fb; border-bottom: 1px solid #e5e7eb; padding: 16px 34px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .info-item label { font-size: 0.65rem; color: #6b7280; text-transform: uppercase; display: block; margin-bottom: 2px; }
    .info-item span { font-size: 0.92rem; font-weight: 700; color: #111; }
    .body { padding: 22px 34px 28px; }
    .s-title { font-size: 0.7rem; font-weight: 800; text-transform: uppercase; letter-spacing: 1.2px; color: #6b7280; margin: 18px 0 10px; display: flex; align-items: center; gap: 8px; }
    .s-title::after { content: ''; flex: 1; height: 1px; background: #e5e7eb; }
    .salary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; }
    .s-card { border: 1px solid #e5e7eb; border-radius: 10px; padding: 11px 13px; background: #fdfdfd; }
    .s-card.highlight { border-color: #0ea5e9; background: #f0f9ff; }
    .s-card .lbl { font-size: 0.68rem; color: #6b7280; text-transform: uppercase; margin-bottom: 3px; }
    .s-card .val { font-size: 1.05rem; font-weight: 700; color: #111; }
    .s-card.highlight .val { color: #0369a1; }
    table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
    thead tr { background: #111827; color: #fff; }
    thead th { padding: 9px 10px; text-align: left; font-size: 0.68rem; text-transform: uppercase; font-weight: 600; }
    thead th.center { text-align: center; }
    tbody tr:nth-child(even) td { background: #f9fafb; }
    tbody td { padding: 8px 10px; border-bottom: 1px solid #e5e7eb; color: #1f2937; }
    .day-badge { display: inline-block; margin-left: 5px; font-size: 0.65rem; color: #6b7280; text-transform: uppercase; }
    .holiday-pill { background: #fee2e2; color: #b91c1c; font-size: 0.62rem; padding: 2px 5px; border-radius: 4px; font-weight: 700; margin-left: 5px; }
    .mult { font-size: 0.68rem; color: #b91c1c; font-weight: 700; }
    td.center { text-align: center; color: #047857; font-weight: 600; }
    td.amt { text-align: right; font-weight: 700; color: #111; }
    .summary-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; margin-top: 12px; }
    .sum-card { background: #f3f4f6; border-radius: 8px; padding: 10px 12px; }
    .sum-card .lbl { font-size: 0.68rem; color: #6b7280; }
    .sum-card .val { font-size: 0.96rem; font-weight: 700; color: #111; margin-top: 2px; }
    .grand-total { margin-top: 20px; background: linear-gradient(135deg, #0a0a0f, #1a0a2e); border-radius: 14px; padding: 22px 26px; color: #fff; }
    .gt-label { font-size: 0.72rem; color: rgba(255,255,255,0.65); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 4px; }
    .gt-amount { font-size: 2.3rem; font-weight: 800; line-height: 1.1; color: #00f3ff; }
    .gt-breakdown { font-size: 0.76rem; color: rgba(255,255,255,0.7); margin-top: 6px; }
    .gt-words { margin-top: 10px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.16); font-size: 0.78rem; color: #e5e7eb; line-height: 1.5; }
    .footer { padding: 14px 34px; background: #f8f9fb; border-top: 1px solid #e5e7eb; display: flex; justify-content: space-between; font-size: 0.7rem; color: #6b7280; }
    @media print {
      body { background: #fff; }
      .page { margin: 0; border-radius: 0; box-shadow: none; max-width: none; }
      .no-print { display: none !important; }
      .grand-total { background: #f3f4f6 !important; color: #111 !important; border: 2px solid #111; }
      .gt-label, .gt-breakdown, .gt-words { color: #111 !important; border-color: #d1d5db !important; }
      .gt-amount { color: #111 !important; }
    }
  </style>
</head>
<body>
  <div class="premium-toolbar no-print">
    <div class="toolbar-logo"><span>⚡</span> MY OVERTIME</div>
    <div class="toolbar-actions">
      <button class="toolbar-btn btn-print" onclick="window.print()">Print / PDF</button>
      <button class="toolbar-btn btn-copy" id="btn-copy">Copy Summary</button>
      <button class="toolbar-btn btn-close" onclick="window.close()">Close</button>
    </div>
  </div>

  <div class="page">
    <div class="top-bar">
      <div class="brand">
        <div class="brand-icon">⚡</div>
        <div class="brand-text">
          <h1>MY OVERTIME</h1>
          <p>${isNew ? "RMG 2026 Draft Gazette" : "RMG 2023 Gazette"} · Pay Slip</p>
        </div>
      </div>
      <div class="slip-title">
        <h2>PAY SLIP</h2>
        <p>${monthName.toUpperCase()} ${year}</p>
      </div>
    </div>

    <div class="emp-bar">
      <div class="info-item"><label>Employee Name</label><span>${name}</span></div>
      <div class="info-item"><label>Floor / Unit</label><span>${floor}</span></div>
      <div class="info-item"><label>Pay Period</label><span>${monthName} ${year}</span></div>
      <div class="info-item"><label>Issue Date</label><span>${today}</span></div>
    </div>

    <div class="body">
      <div class="s-title">Fixed Monthly Salary Breakdown</div>
      <div class="salary-grid">
        <div class="s-card highlight"><div class="lbl">Gross Salary</div><div class="val">৳${gross.toLocaleString()}</div></div>
        <div class="s-card"><div class="lbl">${isConsolidated ? "Consolidated Pay" : "Basic"}</div><div class="val">৳${basic.toLocaleString()}</div></div>
        <div class="s-card"><div class="lbl">House Rent</div><div class="val">৳${house.toLocaleString()}</div></div>
        ${isConsolidated ? "" : `
        <div class="s-card"><div class="lbl">Medical</div><div class="val">৳${medical.toLocaleString()}</div></div>
        <div class="s-card"><div class="lbl">Transport</div><div class="val">৳${transport.toLocaleString()}</div></div>
        <div class="s-card"><div class="lbl">Food</div><div class="val">৳${food.toLocaleString()}</div></div>`}
        <div class="s-card"><div class="lbl">Attendance Bonus</div><div class="val">৳${bonus.toLocaleString()}</div></div>
        <div class="s-card"><div class="lbl">OT Rate / hr</div><div class="val">৳${hourlyRate.toFixed(2)}</div></div>
        <div class="s-card"><div class="lbl">Work Days</div><div class="val">${workDays} days</div></div>
      </div>

      <div class="s-title">Overtime &amp; Work Entries (${totalOtHrs.toFixed(1)} hrs)</div>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th class="center">OT Hrs</th>
            <th class="center">Tiffin</th>
            <th class="center">Night</th>
            <th class="center">Fri. Bill</th>
            <th style="text-align:right">Total</th>
          </tr>
        </thead>
        <tbody>
          ${otRows.join("") || '<tr><td colspan="6" style="text-align:center;color:#6b7280;padding:18px">No overtime entries</td></tr>'}
          <tr style="background:#f3f4f6">
            <td style="font-weight:700">SUBTOTAL</td>
            <td class="center" style="font-weight:700">${totalOtHrs.toFixed(1)} hrs</td>
            <td class="center" style="color:#111;font-weight:700">৳${totalTiffin}</td>
            <td class="center" style="color:#111;font-weight:700">৳${totalNight}</td>
            <td class="center" style="color:#111;font-weight:700">৳${totalFriday}</td>
            <td class="amt">৳${Math.round(totalOtBlock).toLocaleString()}</td>
          </tr>
        </tbody>
      </table>

      <div class="summary-row">
        <div class="sum-card"><div class="lbl">OT Earnings</div><div class="val">৳${Math.round(totalOtEarnings).toLocaleString()}</div></div>
        <div class="sum-card"><div class="lbl">Tiffin Bill</div><div class="val">৳${totalTiffin.toLocaleString()}</div></div>
        <div class="sum-card"><div class="lbl">Night Bill</div><div class="val">৳${totalNight.toLocaleString()}</div></div>
        <div class="sum-card"><div class="lbl">Friday Bill</div><div class="val">৳${totalFriday.toLocaleString()}</div></div>
      </div>

      ${otherRows.length > 0 ? `
      <div class="s-title">Other Entries (Leave / Bonus)</div>
      <table>
        <thead><tr><th>Date</th><th class="center" colspan="4">Type</th><th style="text-align:right">Amount</th></tr></thead>
        <tbody>${otherRows.join("")}</tbody>
      </table>` : ""}

      <div class="grand-total">
        <div class="gt-label">Total Net Pay — ${monthName} ${year}</div>
        <div class="gt-amount">৳${Math.round(grandTotal).toLocaleString()}</div>
        <div class="gt-breakdown">
          Gross ৳${gross.toLocaleString()} + Att. Bonus ৳${bonus.toLocaleString()} + OT &amp; Bills ৳${Math.round(totalOtBlock).toLocaleString()}${otherEarnings ? ` + Other ৳${Math.round(otherEarnings).toLocaleString()}` : ""}${totalDeductions ? ` − Ded./Advance ৳${Math.round(totalDeductions).toLocaleString()}` : ""}
        </div>
        <div class="gt-words">
          <div><b>In Words:</b> ${wordsEn}</div>
          <div><b>কথায়:</b> ${wordsBn}</div>
        </div>
      </div>
    </div>

    <div class="footer">
      <span>My Overtime BD · ${monthName} ${year}</span>
      <span>Personal worker record · DIFE Helpline: 16357</span>
    </div>
  </div>

  <script>
    document.getElementById('btn-copy').addEventListener('click', function () {
      var text = ${summaryJson};
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
          .then(function () { alert('Pay slip summary copied!'); })
          .catch(function () { alert('Could not copy automatically.'); });
      } else {
        alert(text);
      }
    });
  </script>
</body>
</html>`;
}
