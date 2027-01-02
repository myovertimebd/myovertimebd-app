import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateEntry,
  calculateMonth,
  entriesToCsv,
  escapeHtml,
  formatDigits,
  getAutoBills,
  getBanglaDate,
  getHoliday,
  getNextPrayerKey,
  getPaydayCountdown,
  getUpcomingHolidays,
  getNextHoliday,
  buildTickerText,
  tickerParts,
  cleanTickerText,
  holidaysForYear,
  isEidAzhaSeason,
  makeEntryId,
  numberToWordsBn,
  numberToWordsEn,
  settingsForMonth,
  withNewSalary,
} from "../app/lib/pay.mjs";
import {
  calculateAnnualIncrement,
  calculateEarnedLeave,
  calculateFestivalBonus,
  calculateFinalSettlement,
  calculateFlexibleSalary,
  calculateGazette2023,
  calculateMaternityLeave,
  calculateOvertimePay,
  calculateRmg2026,
  calculateSalaryBreakdown,
  checkCondition4,
} from "../app/lib/salary-calculator.mjs";
import { generatePaySlipHTML } from "../app/components/PaySlip.js";

test("withNewSalary preserves future records when editing an earlier month", () => {
  const initial = {
    gross: 17000,
    basic: 9180,
    house: 4590,
    medical: 1000,
    transport: 730,
    food: 1500,
    allowance: 3230,
    bonus: 725,
    hourlyRate: 88.27,
    salaryStructure: "rmg-2026",
    salaryHistory: [
      { from: "2026-12", gross: 17000, basic: 9180, house: 4590, medical: 1000, transport: 730, food: 1500, allowance: 3230, bonus: 725, hourlyRate: 88.27, salaryStructure: "rmg-2026" },
      { from: "2027-01", gross: 19202, basic: 10648, house: 5324, medical: 1000, transport: 730, food: 1500, allowance: 3230, bonus: 725, hourlyRate: 102.38, salaryStructure: "rmg-2026" },
    ],
  };

  const editedDec = { ...initial.salaryHistory[0], gross: 17500, basic: 9513, house: 4757, hourlyRate: 91.47 };
  const updated = withNewSalary(initial, editedDec, "2026-12");

  assert.equal(updated.salaryHistory.length, 2);
  assert.equal(updated.salaryHistory[0].from, "2026-12");
  assert.equal(updated.salaryHistory[0].gross, 17500);
  assert.equal(updated.salaryHistory[1].from, "2027-01");
  assert.equal(updated.salaryHistory[1].gross, 19202);
  assert.equal(updated.gross, 19202);
  assert.equal(settingsForMonth(updated, "2026-12").gross, 17500);
  assert.equal(settingsForMonth(updated, "2027-02").gross, 19202);
});

test("withNewSalary initializes history when empty and sorts out-of-order inserts", () => {
  const base = { gross: 12500, basic: 6700, house: 3350, medical: 750, transport: 450, food: 1250, allowance: 2450, bonus: 500, hourlyRate: 64.42, salaryStructure: "gazette-2023" };
  const next = withNewSalary(base, { ...base, gross: 17000, basic: 9180, house: 4590, hourlyRate: 88.27, salaryStructure: "rmg-2026" }, "2026-12");
  assert.equal(next.salaryHistory.length, 2);
  assert.equal(settingsForMonth(next, "2026-11").gross, 12500);
  assert.equal(settingsForMonth(next, "2026-12").gross, 17000);
});

test("calculateRmg2026, Gazette 2023, Apprentice, flexible & overtime helpers", () => {
  const g4 = calculateRmg2026(17000);
  assert.equal(g4.basic, 9180);
  assert.equal(g4.house, 4590);
  assert.equal(g4.medical, 1000);
  assert.equal(g4.transport, 730);
  assert.equal(g4.food, 1500);
  assert.equal(g4.allowance, 3230);
  assert.equal(g4.hourlyRate, 88.27);
  assert.deepEqual(calculateSalaryBreakdown({ mode: "rmg-2026", gross: 17000 }), g4);

  // Final gazette (29 Dec 2026): the apprentice wage is split like every other grade.
  const app26 = calculateRmg2026(13505);
  assert.equal(app26.consolidated, false);
  assert.equal(app26.basic, 6850);
  assert.equal(app26.house, 3425);
  assert.equal(app26.allowance, 3230);
  assert.equal(app26.hourlyRate, 65.87);

  const g23 = calculateGazette2023(12500);
  assert.equal(g23.medical, 750);
  assert.equal(g23.transport, 450);
  assert.equal(g23.food, 1250);
  assert.deepEqual(calculateSalaryBreakdown({ mode: "gazette-2023", gross: 12500 }), g23);

  const app23 = calculateGazette2023(9875);
  assert.equal(app23.consolidated, true);

  const flex = calculateFlexibleSalary({ basic: 10400, house: 5200, medical: 1000, transport: 730, food: 1500 });
  assert.equal(flex.gross, 18830);
  assert.equal(flex.hourlyRate, 100);

  assert.equal(calculateOvertimePay(4, 88.274).total, 353.08);
});

test("Condition #4 guarantees at least +2,000 raise over 2023 gross", () => {
  const resLow = checkCondition4({ prev2023Gross: 12500, gradeFloorGross: 17000 });
  assert.equal(resLow.guaranteedGross, 17000);
  assert.equal(resLow.triggeredByCondition4, false);

  const resHigh = checkCondition4({ prev2023Gross: 16000, gradeFloorGross: 17000 });
  assert.equal(resHigh.guaranteedGross, 18000);
  assert.equal(resHigh.triggeredByCondition4, true);
  assert.equal(resHigh.raiseFrom2023, 2000);
});

test("5% annual increment compounds basic cleanly", () => {
  const plan = calculateAnnualIncrement({ gross: 17000, pct: 5, years: 3, mode: "rmg-2026" });
  assert.equal(plan.projections.length, 3);
  assert.equal(plan.projections[0].basic, 9639);
  assert.equal(plan.projections[0].gross, 9639 + 4820 + 3230);
});

test("2026 and 2027 BD holidays reflect official updates and remove March 17", () => {
  const h2026 = holidaysForYear(2026);
  const h2027 = holidaysForYear(2027);
  assert.equal(h2026["2-17"], undefined);
  assert.equal(h2027["2-17"], undefined);
  assert.equal(h2027["2-8"], "Eid-ul-Fitr");
  assert.equal(h2027["2-9"], "Eid-ul-Fitr");
  assert.equal(h2027["4-15"], "Eid-ul-Azha");
  assert.equal(h2027["4-16"], "Eid-ul-Azha");
  assert.equal(h2027["9-9"], "Durga Puja (Mahanabami)");
  assert.equal(h2027["9-10"], "Bijoya Dashami");
  assert.equal(h2027["10-7"], "National Solidarity Day");

  const next = getUpcomingHolidays(new Date(2026, 11, 15), 2);
  assert.equal(next[0].engName, "Victory Day");
  assert.equal(next[0].diff, 1);
  assert.equal(next[1].engName, "Christmas");
});

test("getBanglaDate and getPaydayCountdown handle boundaries properly", () => {
  const boishakh = getBanglaDate(new Date(2026, 3, 14)); // Apr 14, 2026
  assert.equal(boishakh.day, 1);
  assert.equal(boishakh.monthIndex, 0);
  assert.equal(boishakh.year, 1433);

  const chaitraEnd = getBanglaDate(new Date(2026, 3, 13)); // Apr 13, 2026
  assert.equal(chaitraEnd.monthIndex, 11);
  assert.equal(chaitraEnd.year, 1432);

  assert.equal(getPaydayCountdown(new Date(2026, 11, 15), 7), 23);
  assert.equal(getPaydayCountdown(new Date(2026, 11, 7), 7), 0);
  assert.equal(getPaydayCountdown(new Date(2026, 11, 2), 7), 5);
});

test("isEidAzhaSeason, calculateEntry, and calculateMonth('all') work cleanly", () => {
  assert.equal(isEidAzhaSeason(new Date(2026, 4, 28)), true);
  assert.equal(isEidAzhaSeason(new Date(2027, 4, 17)), true);
  assert.equal(isEidAzhaSeason(new Date(2026, 11, 15)), false);

  const settings = { gross: 17000, bonus: 725, hourlyRate: 100, tiffinRate: 30, nightRate: 50, holidayMultiplier: 2 };
  const entries = [
    { id: "1", date: "2026-12-16", type: "work", ot: 4, tiffin: true, night: false, friday: 0 },
    { id: "2", date: "2026-12-15", type: "eid-bonus", amount: 5000 },
    { id: "3", date: "2026-11-10", ot: 2, tiffin: false, night: false, friday: 0 }, // legacy entry without type
  ];
  assert.equal(getHoliday(new Date(2026, 11, 16)), "Victory Day");
  // v3.6.3: holiday OT is paid at the normal OT rate; an old saved holidayMultiplier (2) is ignored.
  const victoryDay = calculateEntry(entries[0], settings);
  assert.equal(victoryDay.holiday, "Victory Day");
  assert.equal(victoryDay.multiplier, 1);
  assert.equal(victoryDay.otPay, 400);
  assert.equal(victoryDay.total, 430);
  assert.equal(calculateMonth(entries, settings, "2026-12").grandTotal, 17000 + 725 + 430 + 5000);
  assert.equal(calculateMonth(entries, settings, "all").grandTotal, 430 + 5000 + 200);
});

test("escapeHtml, amount-in-words, and generatePaySlipHTML escape safely", () => {
  assert.equal(escapeHtml("R&D O'Brien <script>"), "R&amp;D O&#39;Brien &lt;script&gt;");
  assert.equal(numberToWordsEn(17725), "Seventeen Thousand Seven Hundred Twenty Five Taka Only");
  assert.equal(numberToWordsBn(17725), "সতেরো হাজার সাত শত পঁচিশ টাকা মাত্র");

  const html = generatePaySlipHTML(
    { year: 2026, monthIndex: 11 },
    [{ id: "1", date: "2026-12-16", type: "work", ot: 4, tiffin: true, night: false, friday: 0 }],
    { name: "R&D <script>alert(1)</script>", floor: "Line O'Neil", salaryStructure: "rmg-2026", gross: 17000, basic: 9180, house: 4590, medical: 1000, transport: 730, food: 1500, bonus: 725, hourlyRate: 88.27, tiffinRate: 30, nightRate: 50, holidayMultiplier: 2 }
  );
  assert.ok(html.includes("R&amp;D &lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(html.includes("Line O&#39;Neil"));
  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(html.includes("DIFE Helpline: 16357"));
  assert.ok(html.includes("কথায়:"));
});

test("formatDigits, getNextPrayerKey, and entriesToCsv handle edge cases", () => {
  assert.equal(formatDigits("৳19,630", false), "৳19,630");
  assert.equal(formatDigits("৳19,630", true), "৳১৯,৬৩০");

  const prayers = { Fajr: "05:13 AM", Dhuhr: "11:58 AM", Asr: "03:45 PM", Maghrib: "05:15 PM", Isha: "06:35 PM" };
  assert.equal(getNextPrayerKey(prayers, new Date(2026, 11, 15, 10, 0)), "Dhuhr");
  assert.equal(getNextPrayerKey(prayers, new Date(2026, 11, 15, 17, 0)), "Maghrib");
  assert.equal(getNextPrayerKey(prayers, new Date(2026, 11, 15, 22, 0)), "Fajr");
  assert.equal(getNextPrayerKey({ Fajr: "05:15", Dhuhr: "12:00", Asr: "16:00", Maghrib: "17:20", Isha: "18:45" }, new Date(2026, 11, 15, 13, 30)), "Asr");

  const csv = entriesToCsv(
    [
      { id: "1", date: "2026-12-16", type: "work", ot: 4, tiffin: true, night: false, friday: 0 },
      { id: "2", date: "2026-12-17", type: "=CMD()", ot: 0, amount: 500 },
    ],
    { gross: 17000, bonus: 725, hourlyRate: 100, tiffinRate: 30, nightRate: 50, holidayMultiplier: 2 }
  );
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"2026-12-16","work","4","1","400","Yes","30","No","0","0","0","0","430"'));
  assert.ok(csv.includes('"\'=CMD()"'));
});

test("getAutoBills enforces 0-3h none, 4-6h tiffin only, 7h+ tiffin + night", () => {
  for (const h of [0, 1, 2, 3, 3.5, 3.9]) {
    assert.deepEqual(getAutoBills(h), { tiffin: false, night: false }, `failed at ${h}h`);
  }
  for (const h of [4, 4.5, 5, 6, 6.5, 6.9]) {
    assert.deepEqual(getAutoBills(h), { tiffin: true, night: false }, `failed at ${h}h`);
  }
  for (const h of [7, 7.5, 8, 10, 12]) {
    assert.deepEqual(getAutoBills(h), { tiffin: true, night: true }, `failed at ${h}h`);
  }
  assert.deepEqual(getAutoBills(5, { tiffinMinHours: 3, nightMinHours: 5 }), { tiffin: true, night: true });
});

test("makeEntryId generates unique date-prefixed IDs", () => {
  const a = makeEntryId("2026-12-15");
  const b = makeEntryId("2026-12-15");
  assert.ok(a.startsWith("2026-12-15-"));
  assert.notEqual(a, b);
});

test("Labor Law Toolkit calculators (EL, Maternity, Festival Bonus, Final Settlement)", () => {
  const el = calculateEarnedLeave({ workDays: 270, gross: 18000 });
  assert.equal(el.earnedDays, 15);
  assert.equal(el.encashmentAmount, 9000);

  const mat = calculateMaternityLeave({ gross: 18000, expectedDeliveryDate: "2027-03-01" });
  assert.equal(mat.totalDays, 112);
  assert.equal(mat.estimatedBenefit, 67200);
  assert.equal(mat.startDate, "2027-01-04");
  assert.equal(mat.endDate, "2027-04-26");

  assert.equal(calculateFestivalBonus({ basic: 9180, serviceMonths: 12 }).bonusAmount, 9180);
  assert.equal(calculateFestivalBonus({ basic: 9180, serviceMonths: 6 }).bonusAmount, 4590);
  assert.equal(calculateFestivalBonus({ basic: 10000, serviceMonths: 2, customPct: 40 }).bonusAmount, 4000);

  const fsResign = calculateFinalSettlement({ basic: 9000, gross: 18000, yearsOfService: 6, remainingElDays: 10, pendingSalary: 2000, mode: "resign" });
  assert.equal(fsResign.daysPerYear, 14);
  assert.equal(fsResign.serviceBenefit, 25200);
  assert.equal(fsResign.elEncashment, 6000);
  assert.equal(fsResign.totalSettlement, 33200);

  const fsTerm = calculateFinalSettlement({ basic: 9000, gross: 18000, yearsOfService: 3, remainingElDays: 5, pendingSalary: 0, mode: "termination" });
  assert.equal(fsTerm.daysPerYear, 30);
  assert.equal(fsTerm.serviceBenefit, 27000);
});

import { calculatePunchOt, comparePaySlip, hashPin } from "../app/lib/pay.mjs";

test("v3.5.0: advance/deduction reduce net grandTotal, punch-in/out OT, mismatch checker & PIN hash", async () => {
  const settings = { gross: 17000, bonus: 725, hourlyRate: 100, tiffinRate: 30, nightRate: 50, holidayMultiplier: 2 };
  const entries = [
    { id: "1", date: "2026-12-15", type: "work", ot: 4, tiffin: true, night: false, friday: 0 },
    { id: "2", date: "2026-12-16", type: "advance", amount: 2000 },
    { id: "3", date: "2026-12-17", type: "deduction", amount: 10 },
  ];
  const m = calculateMonth(entries, settings, "2026-12");
  assert.equal(m.grossTotal, 17000 + 725 + 430);
  assert.equal(m.deductions, 2010);
  assert.equal(m.grandTotal, 17000 + 725 + 430 - 2010);

  const csv = entriesToCsv(entries, settings);
  assert.ok(csv.includes('"Deduction (BDT)"'));
  assert.ok(csv.includes('"\'-2000"'));

  const day = calculatePunchOt({ punchIn: "08:00", punchOut: "19:30", breakMinutes: 60, regularHours: 8 });
  assert.equal(day.totalWorkedHours, 10.5);
  assert.equal(day.otHours, 2.5);
  assert.equal(day.isOvernight, false);

  const night = calculatePunchOt({ punchIn: "22:00", punchOut: "09:00", breakMinutes: 60, regularHours: 8 });
  assert.equal(night.isOvernight, true);
  assert.equal(night.otHours, 2);

  assert.equal(comparePaySlip({ expectedNet: 16145, actualSlip: 16145 }).status, "match");
  assert.equal(comparePaySlip({ expectedNet: 16145, actualSlip: 15500 }).status, "short");
  assert.equal(comparePaySlip({ expectedNet: 16145, actualSlip: 15500 }).diff, -645);
  assert.equal(comparePaySlip({ expectedNet: 16145, actualSlip: 16500 }).status, "extra");

  const h1 = await hashPin("1234");
  const h2 = await hashPin("1234");
  const h3 = await hashPin("9876");
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

import { APP_VERSION, compareVersions, pickUpdate, pickNotice, pickTicker, localDay, newInstallId, buildPingBody } from "../app/lib/remote.mjs";
import { readFileSync } from "node:fs";

test("v3.6.3: holiday pay slip shows the same rate and never a multiplier", () => {
  const html = generatePaySlipHTML(
    { year: 2026, monthIndex: 11 },
    [{ id: "1", date: "2026-12-16", type: "work", ot: 4, tiffin: false, night: false, friday: 0 }],
    { name: "A", salaryStructure: "rmg-2026", gross: 17000, basic: 9180, house: 4590, medical: 1000, transport: 730, food: 1500, bonus: 725, hourlyRate: 100, tiffinRate: 30, nightRate: 50, holidayMultiplier: 2 }
  );
  assert.ok(html.includes("সমান হার"));
  assert.ok(!html.includes("2.0x"));
});

test("v3.6.3: version compare and update picking", () => {
  assert.equal(compareVersions("3.6.4", "3.6.3"), 1);
  assert.equal(compareVersions("3.10.0", "3.9.9"), 1);
  assert.equal(compareVersions("3.6.3", "3.6.3"), 0);
  assert.equal(compareVersions("3.6.2", "3.6.3"), -1);
  assert.equal(compareVersions("garbage", "3.6.3"), 0);
  const config = { releases: { pwa: { version: "3.6.4", notes: "fix" }, apk: { version: "3.6.3", notes: "" } } };
  assert.deepEqual(pickUpdate(config, "pwa", "3.6.3"), { version: "3.6.4", notes: "fix" });
  assert.equal(pickUpdate(config, "apk", "3.6.3"), null); // same version: no prompt
  assert.equal(pickUpdate(config, "play", "3.6.3"), null); // nothing published for the channel
  assert.equal(pickUpdate(null, "pwa", "3.6.3"), null);
  assert.equal(pickUpdate({ releases: { pwa: { version: 7 } } }, "pwa", "3.6.3"), null);
});

test("v3.6.3: notices are shown once and prefer the user's language", () => {
  const config = { notices: [
    { id: 12, locale: "en", title: "Hello", body: "English" },
    { id: 11, locale: "bn", title: "নোটিশ", body: "বাংলা" },
    { id: 10, locale: "bn", title: "পুরোনো", body: "আগের" },
  ] };
  assert.equal(pickNotice(config, "bn", []).id, "11");
  assert.equal(pickNotice(config, "en", []).id, "12");
  assert.equal(pickNotice(config, "bn", ["11"]).id, "10");
  assert.equal(pickNotice(config, "bn", ["10", "11"]).id, "12"); // falls back to the other language
  assert.equal(pickNotice(config, "bn", [10, 11, 12]), null);
  assert.equal(pickNotice({ notices: "bad" }, "bn", []), null);
});

test("v3.6.3: the daily check-in carries only id, channel and version", () => {
  const id = newInstallId();
  assert.match(id, /^[0-9a-f]{32}$/);
  assert.notEqual(id, newInstallId());
  const body = JSON.parse(buildPingBody(id, "apk"));
  assert.deepEqual(Object.keys(body).sort(), ["channel", "id", "version"]);
  assert.equal(body.version, APP_VERSION);
  assert.equal(JSON.parse(buildPingBody(id, "anything-else")).channel, "pwa");
  assert.equal(localDay(new Date(2027, 0, 2, 23, 59)), "2027-01-02");
});

test("v3.6.3: every version string in the project agrees", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.equal(JSON.parse(read("../package.json")).version, APP_VERSION);
  assert.ok(read("../public/sw.js").includes(`my-overtime-v${APP_VERSION}`));
  const gradle = read("../android/app/build.gradle");
  assert.ok(gradle.includes(`versionName "${APP_VERSION}"`));
  assert.ok(Number(/versionCode (\d+)/.exec(gradle)[1]) >= 3);
});

test("v3.6.4: the home card says FINAL and Settings no longer carries the removed blocks", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.equal(APP_VERSION, "3.6.4");
  const dashboard = read("../app/components/Dashboard.js");
  assert.ok(dashboard.includes("RMG 2026 FINAL") && !dashboard.includes("RMG 2026 DRAFT"));
  const settings = read("../app/components/Settings.js");
  for (const gone of ["RMG 2026 Gazette: Final", "No account or login.", "Anonymous usage count on"]) assert.ok(!settings.includes(gone), gone);
  // Backup and restore stay: they are the only way to move records to another phone.
  for (const kept of ["handleExportBackup", "handleImportBackup", "privacy-policy.html", "terms.html"]) assert.ok(settings.includes(kept), kept);
  // A user who switched the anonymous count off in v3.6.3 stays switched off.
  assert.ok(read("../app/components/RemoteControl.js").includes('localStorage.getItem(STATS_OFF_KEY) === "1"'));
});

import { RMG_2026_GRADES, RMG_2026_STAFF_GRADES, RMG_2026_GAZETTE, upgradeRmg2026Apprentice } from "../app/lib/salary-calculator.mjs";

test("v3.6.3: final RMG gazette (29 Dec 2026) — every worker and staff grade adds up and matches the calculator", () => {
  assert.deepEqual(RMG_2026_GAZETTE, { status: "final", issued: "2026-12-29", effectiveFrom: "2026-12-01" });
  const expected = {
    "g26-4": [17000, 9180, 4590], "g26-3": [19202, 10648, 5324], "g26-2": [20000, 11180, 5590], "g26-1": [21500, 12180, 6090],
    "g26-apprentice": [13505, 6850, 3425],
    "s26-4": [17450, 9480, 4740], "s26-3": [21005, 11850, 5925], "s26-2": [22010, 12520, 6260], "s26-1": [26300, 15380, 7690],
  };
  const all = [...RMG_2026_GRADES, ...RMG_2026_STAFF_GRADES];
  assert.equal(all.length, 9);
  for (const g of all) {
    const [gross, basic, house] = expected[g.id];
    assert.deepEqual([g.gross, g.basic, g.house], [gross, basic, house], g.id);
    assert.equal(g.basic + g.house + g.medical + g.transport + g.food, g.gross, g.id);
    assert.equal(g.house * 2, g.basic, g.id);
    const calc = calculateRmg2026(g.gross);
    assert.deepEqual([calc.basic, calc.house, calc.allowance, calc.consolidated], [basic, house, 3230, false], g.id);
    assert.equal(calc.hourlyRate, Number(((basic / 208) * 2).toFixed(2)), g.id);
  }
  // Examples printed in the gazette for the +2,000 guarantee.
  assert.equal(checkCondition4({ prev2023Gross: 16500, gradeFloorGross: 17000 }).guaranteedGross, 18500);
  assert.equal(checkCondition4({ prev2023Gross: 17000, gradeFloorGross: 17000 }).guaranteedGross, 19000);
  assert.equal(checkCondition4({ prev2023Gross: 17300, gradeFloorGross: 17000 }).guaranteedGross, 19300);
  assert.equal(checkCondition4({ prev2023Gross: 20500, gradeFloorGross: 22010 }).guaranteedGross, 22500);
  assert.equal(checkCondition4({ prev2023Gross: 22010, gradeFloorGross: 22010 }).guaranteedGross, 24010);
  // Gazette example for the 5% yearly increment: basic 11,180 -> 11,739.
  assert.equal(calculateAnnualIncrement({ gross: 20000, pct: 5, years: 1 }).projections[0].basic, 11739);
});

test("v3.6.3: only the old app-generated apprentice default is corrected; other saves are untouched", () => {
  const old = { salaryStructure: "rmg-2026", gross: 13505, basic: 13505, house: 0, medical: 0, transport: 0, food: 0, allowance: 0, hourlyRate: 129.86, bonus: 725 };
  const fixed = upgradeRmg2026Apprentice(old);
  assert.deepEqual([fixed.basic, fixed.house, fixed.medical, fixed.transport, fixed.food, fixed.allowance, fixed.hourlyRate], [6850, 3425, 1000, 730, 1500, 3230, 65.87]);
  assert.equal(fixed.gross, 13505);
  assert.equal(fixed.bonus, 725);
  const grade4 = { salaryStructure: "rmg-2026", gross: 17000, basic: 9180, house: 4590, hourlyRate: 88.27 };
  assert.equal(upgradeRmg2026Apprentice(grade4), grade4);
  const custom = { ...old, hourlyRate: 100 };
  assert.equal(upgradeRmg2026Apprentice(custom), custom);
  const legacy = { salaryStructure: "gazette-2023", gross: 9875, basic: 9875, house: 0, hourlyRate: 94.95 };
  assert.equal(upgradeRmg2026Apprentice(legacy), legacy);
  assert.equal(upgradeRmg2026Apprentice(null), null);
});

test("holiday countdown points at the festival day, not the first day of the holiday block", () => {
  // Official 2027 list: Eid-ul-Fitr holiday 8-12 March, Eid day 10 March.
  const early = getNextHoliday(new Date(2027, 2, 6)); // 6 March: Shab-e-Qadr (7 March) comes first
  assert.equal(early.engName, "Shab-e-Qadr");
  assert.equal(early.diff, 1);
  const list = getUpcomingHolidays(new Date(2027, 2, 6), 3);
  assert.deepEqual(list.map((h) => h.engName), ["Shab-e-Qadr", "Eid-ul-Fitr", "Independence Day"]);
  assert.equal(list[1].dateStr, "Mar 10");
  assert.equal(list[1].diff, 4);

  const firstHolidayDay = getNextHoliday(new Date(2027, 2, 8));
  assert.equal(firstHolidayDay.engName, "Eid-ul-Fitr");
  assert.equal(firstHolidayDay.diff, 2, "8 March is a holiday but Eid is still two days away");
  assert.equal(firstHolidayDay.phase, "upcoming");
  assert.equal(getNextHoliday(new Date(2027, 2, 10)).diff, 0);
  const dayAfter = getNextHoliday(new Date(2027, 2, 11));
  assert.equal(dayAfter.engName, "Eid-ul-Fitr");
  assert.equal(dayAfter.phase, "after");
  assert.equal(getNextHoliday(new Date(2027, 2, 13)).engName, "Independence Day");

  // Eid-ul-Azha holiday 15-20 May, Eid day 17 May; 20 May is also Buddha Purnima.
  assert.equal(getNextHoliday(new Date(2027, 4, 15)).diff, 2);
  assert.equal(getNextHoliday(new Date(2027, 4, 19)).phase, "after");
  assert.equal(getNextHoliday(new Date(2027, 4, 20)).engName, "Eid-ul-Azha / Buddha Purnima");

  // Across the year end: after Christmas 2027 the next one is 21 February 2028.
  const nextYear = getNextHoliday(new Date(2027, 11, 26));
  assert.equal(nextYear.engName, "Shaheed Day");
  assert.equal(nextYear.year, 2028);
  assert.equal(nextYear.diff, 57);
});

test("running line: correct wording, digits follow the setting, no '0 days' and no early 'today is Eid'", () => {
  const bn = (date, extra = {}) => buildTickerText({ today: date, payDay: 7, lang: "bn", bnDigits: true, ...extra });
  const en = (date, extra = {}) => buildTickerText({ today: date, payDay: 7, lang: "en", ...extra });

  assert.equal(
    bn(new Date(2027, 0, 2)),
    "বেতনের আর <b>৫ দিন</b> বাকি • পবিত্র শবে বরাত আর <b>২২ দিন</b> পরে (২৪ জানুয়ারি, চাঁদ দেখা সাপেক্ষে) • আজকের কাজ সেভ করতে ভুলবেন না!"
  );
  assert.equal(
    en(new Date(2027, 0, 2)),
    "Payday in <b>5 days</b> • Shab-e-Barat in <b>22 days</b> (Jan 24, subject to moon sighting) • Don't forget to log today's work!"
  );

  // The user's "Bengali digits" setting is off by default: the line then uses the same digits as the rest of the screen.
  assert.equal(
    buildTickerText({ today: new Date(2027, 0, 2), payDay: 7, lang: "bn" }),
    "বেতনের আর <b>5 দিন</b> বাকি • পবিত্র শবে বরাত আর <b>22 দিন</b> পরে (24 জানুয়ারি, চাঁদ দেখা সাপেক্ষে) • আজকের কাজ সেভ করতে ভুলবেন না!"
  );

  // Pay day itself and the day before.
  assert.match(bn(new Date(2027, 0, 7)), /^আজ <b>বেতনের দিন<\/b>! • /);
  assert.match(bn(new Date(2027, 0, 6)), /^<b>আগামীকাল<\/b> বেতনের দিন • /);
  assert.doesNotMatch(bn(new Date(2027, 0, 7)), /০ দিন|0 দিন/);
  assert.match(en(new Date(2027, 0, 7)), /^<b>Payday is today<\/b>! • /);

  // 8 March 2027 is the first Eid holiday, but Eid itself is 10 March.
  assert.match(bn(new Date(2027, 2, 8)), /পবিত্র ঈদুল ফিতর আর <b>২ দিন<\/b> পরে \(১০ মার্চ, চাঁদ দেখা সাপেক্ষে\)/);
  assert.doesNotMatch(bn(new Date(2027, 2, 8)), /আজ <b>পবিত্র ঈদুল ফিতর/);
  assert.match(bn(new Date(2027, 2, 9)), /আগামীকাল <b>পবিত্র ঈদুল ফিতর<\/b> \(চাঁদ দেখা সাপেক্ষে\)/);
  assert.match(bn(new Date(2027, 2, 10)), /আজ <b>পবিত্র ঈদুল ফিতর<\/b>!/);
  assert.match(bn(new Date(2027, 2, 11)), /<b>পবিত্র ঈদুল ফিতর<\/b>-এর ছুটি চলছে/);
  // A fixed-date holiday carries no moon note.
  assert.match(bn(new Date(2027, 2, 20)), /স্বাধীনতা দিবস আর <b>৬ দিন<\/b> পরে \(২৬ মার্চ\)/);

  // No ASCII digits are left in the Bengali line on any day of 2027.
  for (let d = new Date(2027, 0, 1); d.getFullYear() === 2027; d.setDate(d.getDate() + 1)) {
    const line = bn(new Date(d));
    assert.doesNotMatch(line, /[0-9]/, `ASCII digit on ${d.toDateString()}: ${line}`);
    assert.equal(tickerParts({ today: new Date(d), lang: "bn" }).length, 3);
    assert.doesNotMatch(buildTickerText({ today: new Date(d), lang: "bn" }), /[০-৯]/, "digits setting off: no Bengali digits");
  }
});

test("running line obeys the owner's admin-panel settings and stays plain text", () => {
  const day = new Date(2027, 0, 2);
  const own = { text: "সবাইকে নতুন বছরের শুভেচ্ছা", pay: true, holiday: true };
  assert.equal(
    buildTickerText({ today: day, lang: "bn", bnDigits: true, remote: own }),
    "বেতনের আর <b>৫ দিন</b> বাকি • পবিত্র শবে বরাত আর <b>২২ দিন</b> পরে (২৪ জানুয়ারি, চাঁদ দেখা সাপেক্ষে) • সবাইকে নতুন বছরের শুভেচ্ছা"
  );
  assert.equal(buildTickerText({ today: day, lang: "bn", remote: { ...own, holiday: false } }), "বেতনের আর <b>5 দিন</b> বাকি • সবাইকে নতুন বছরের শুভেচ্ছা");
  assert.equal(buildTickerText({ today: day, lang: "bn", remote: { ...own, pay: false, holiday: false } }), "সবাইকে নতুন বছরের শুভেচ্ছা");
  // English-language users also see the owner's sentence.
  assert.match(buildTickerText({ today: day, lang: "en", remote: own }), / • সবাইকে নতুন বছরের শুভেচ্ছা$/);
  // Markup from the server can never become markup in the app.
  assert.equal(cleanTickerText("  <b>নমস্কার</b>\n <script>x</script> "), "bনমস্কার/b scriptx/script");
  assert.equal(cleanTickerText("ক".repeat(400)).length, 160);
  // An empty owner text falls back to the built-in sentence.
  assert.match(buildTickerText({ today: day, lang: "bn", remote: { text: "   ", pay: true, holiday: true } }), /আজকের কাজ সেভ করতে ভুলবেন না!$/);
});

test("pickTicker accepts only a well-formed published ticker", () => {
  assert.equal(pickTicker(null), null);
  assert.equal(pickTicker({}), null);
  assert.equal(pickTicker({ ticker: null }), null);
  assert.equal(pickTicker({ ticker: "লেখা" }), null);
  assert.equal(pickTicker({ ticker: { text: 5 } }), null);
  assert.equal(pickTicker({ ticker: { text: "  " } }), null);
  assert.deepEqual(pickTicker({ ticker: { id: 3, text: " শুভেচ্ছা  সবাইকে ", pay: false } }), { text: "শুভেচ্ছা সবাইকে", pay: false, holiday: true });
  assert.deepEqual(pickTicker({ ticker: { text: "<i>x</i>", pay: true, holiday: false } }), { text: "ix/i", pay: true, holiday: false });
  assert.equal(pickTicker({ ticker: { text: "ক".repeat(500) } }).text.length, 160);
});

test("running line layout: the track is not capped to the screen width (copies must not overlap)", async () => {
  const { readFile } = await import("node:fs/promises");
  const dashboard = await readFile(new URL("../app/components/Dashboard.js", import.meta.url), "utf8");
  const track = dashboard.slice(dashboard.indexOf(".ticker-track {"), dashboard.indexOf(".countdown-ticker:hover"));
  // globals.css sets `* { max-width: 100% }`; the track and both copies have to opt out of it.
  assert.match(track, /\.ticker-track \{[^}]*width: max-content;[^}]*max-width: none;/);
  assert.match(track, /\.ticker-track span \{[^}]*flex: none;[^}]*max-width: none;[^}]*white-space: nowrap;/);
  // Both copies carry the same trailing gap, so the loop point is seamless.
  assert.equal((dashboard.match(/style=\{\{ paddingRight: "48px" \}\}>\{renderInlineBold\(countdownText\)\}/g) || []).length, 2);
});
