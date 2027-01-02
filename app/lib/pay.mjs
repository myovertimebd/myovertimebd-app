// Shared pay, holiday, Bangla-date, formatting, escaping and offline-fallback logic.
// Dashboard, History, Utilities, BanglaCalendarView and PaySlip all use this single source.

export const num = (value, fallback = 0) => {
  if (value === "" || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

// Proper HTML entity escaping (preserves &, ', " safely without stripping characters).
export const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const toBnDigits = (value) => String(value).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);

// Fixed Bangladesh national holidays (same month/day every year; 0-indexed month).
// Note: March 17 removed from 2026+ official list.
const FIXED_HOLIDAYS = {
  "1-21": "Shaheed Day",
  "2-26": "Independence Day",
  "3-14": "Pohela Boishakh",
  "4-1": "May Day",
  "7-5": "July Mass Uprising Day",
  "10-7": "National Solidarity Day",
  "11-16": "Victory Day",
  "11-25": "Christmas",
};

// 2026 Bangladesh Public Holidays (0-indexed month).
const HOLIDAYS_2026 = {
  ...FIXED_HOLIDAYS,
  "2-19": "Eid-ul-Fitr",
  "2-20": "Eid-ul-Fitr",
  "2-21": "Eid-ul-Fitr",
  "2-22": "Eid-ul-Fitr",
  "2-23": "Eid-ul-Fitr",
  "4-28": "Eid-ul-Azha",
  "4-29": "Eid-ul-Azha",
  "4-30": "Eid-ul-Azha",
  "5-26": "Ashura",
  "7-26": "Eid-e-Miladunnabi",
  "9-21": "Durga Puja",
};

// Official 2027 Bangladesh Public Holidays (MoPA notification, Nov 5, 2026; 0-indexed month).
// Lunar holidays (*) are subject to moon sighting.
const HOLIDAYS_2027 = {
  ...FIXED_HOLIDAYS,
  "0-24": "Shab-e-Barat",
  "2-5": "Jumatul Bida",
  "2-7": "Shab-e-Qadr",
  "2-8": "Eid-ul-Fitr",
  "2-9": "Eid-ul-Fitr",
  "2-10": "Eid-ul-Fitr",
  "2-11": "Eid-ul-Fitr",
  "2-12": "Eid-ul-Fitr",
  "4-15": "Eid-ul-Azha",
  "4-16": "Eid-ul-Azha",
  "4-17": "Eid-ul-Azha",
  "4-18": "Eid-ul-Azha",
  "4-19": "Eid-ul-Azha",
  "4-20": "Eid-ul-Azha / Buddha Purnima",
  "5-16": "Ashura",
  "7-15": "Eid-e-Miladunnabi",
  "7-25": "Janmashtami",
  "9-9": "Durga Puja (Mahanabami)",
  "9-10": "Bijoya Dashami",
};

export const HOLIDAY_LABELS_BN = {
  "Shaheed Day": "শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস",
  "Shab-e-Barat": "পবিত্র শবে বরাত",
  "Jumatul Bida": "জুমাতুল বিদা",
  "Shab-e-Qadr": "পবিত্র শবে কদর",
  "Eid-ul-Fitr": "পবিত্র ঈদুল ফিতর",
  "Independence Day": "স্বাধীনতা দিবস",
  "Pohela Boishakh": "পহেলা বৈশাখ",
  "May Day": "মে দিবস",
  "Eid-ul-Azha": "পবিত্র ঈদুল আজহা",
  "Eid-ul-Azha / Buddha Purnima": "বুদ্ধ পূর্ণিমা ও ঈদুল আজহার ছুটি",
  "Buddha Purnima": "বুদ্ধ পূর্ণিমা",
  "Ashura": "পবিত্র আশুরা",
  "July Mass Uprising Day": "জুলাই গণঅভ্যুত্থান দিবস",
  "Eid-e-Miladunnabi": "ঈদে মিলাদুন্নবী (সা.)",
  "Janmashtami": "শুভ জন্মাষ্টমী",
  "Durga Puja": "দুর্গাপূজা",
  "Durga Puja (Mahanabami)": "দুর্গাপূজা (মহানবমী)",
  "Bijoya Dashami": "বিজয়া দশমী",
  "National Solidarity Day": "জাতীয় বিপ্লব ও সংহতি দিবস",
  "Victory Day": "বিজয় দিবস",
  "Christmas": "বড় দিন",
};

export const holidayLabelBn = (engName) => HOLIDAY_LABELS_BN[engName] || engName;

export const holidaysForYear = (year) =>
  year === 2026 ? HOLIDAYS_2026 : year === 2027 ? HOLIDAYS_2027 : FIXED_HOLIDAYS;

export const getHoliday = (date) =>
  holidaysForYear(date.getFullYear())[`${date.getMonth()}-${date.getDate()}`] || null;

// The festival day itself inside a multi-day public holiday (0-indexed month).
// Countdowns point at this day, not at the first day of the holiday block.
const HOLIDAY_MAIN_DAYS = {
  2026: { "Eid-ul-Fitr": "2-21", "Eid-ul-Azha": "4-28" },
  2027: { "Eid-ul-Fitr": "2-10", "Eid-ul-Azha": "4-17" },
};

// Dates that follow the moon: the gazette date can move by a day.
const LUNAR_HOLIDAYS = new Set([
  "Shab-e-Barat", "Jumatul Bida", "Shab-e-Qadr", "Eid-ul-Fitr", "Eid-ul-Azha",
  "Eid-ul-Azha / Buddha Purnima", "Buddha Purnima", "Ashura", "Eid-e-Miladunnabi",
]);

// Single-source upcoming holiday list across current & next year.
// One item per holiday. `date` is the festival day while it is still ahead (phase "upcoming");
// on the remaining days of a multi-day holiday it is today or the next such day (phase "after").
export function getUpcomingHolidays(inputDate = new Date(), limit = 4) {
  const todayMidnight = new Date(inputDate.getFullYear(), inputDate.getMonth(), inputDate.getDate());
  const list = [];

  for (const year of [todayMidnight.getFullYear(), todayMidnight.getFullYear() + 1]) {
    const groups = new Map();
    for (const [key, engName] of Object.entries(holidaysForYear(year))) {
      const [m, d] = key.split("-").map(Number);
      if (!groups.has(engName)) groups.set(engName, []);
      groups.get(engName).push({ key, date: new Date(year, m, d) });
    }
    for (const [engName, days] of groups) {
      days.sort((a, b) => a.date - b.date);
      const last = days[days.length - 1];
      if (last.date < todayMidnight) continue;
      const mainKey = HOLIDAY_MAIN_DAYS[year] && HOLIDAY_MAIN_DAYS[year][engName];
      const main = days.find((x) => x.key === mainKey) || days[0];
      const upcoming = main.date >= todayMidnight;
      const shown = upcoming ? main : days.find((x) => x.date >= todayMidnight);
      list.push({
        key: `${year}-${shown.key}`,
        engName,
        bnName: holidayLabelBn(engName),
        date: shown.date,
        year,
        dateStr: shown.date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        diff: Math.round((shown.date - todayMidnight) / 86400000),
        phase: upcoming ? "upcoming" : "after",
        lunar: LUNAR_HOLIDAYS.has(engName),
      });
    }
  }

  list.sort((a, b) => a.date - b.date);
  return list.slice(0, limit);
}

export function getNextHoliday(inputDate = new Date()) {
  return getUpcomingHolidays(inputDate, 1)[0] || null;
}

export function getPaydayCountdown(inputDate = new Date(), payDay = 7) {
  const safeDay = Math.max(1, Math.min(28, Math.floor(num(payDay, 7)) || 7));
  const today = new Date(inputDate.getFullYear(), inputDate.getMonth(), inputDate.getDate());
  const salaryDate = new Date(today.getFullYear(), today.getMonth(), safeDay);
  if (today.getDate() > safeDay) salaryDate.setMonth(salaryDate.getMonth() + 1);
  return Math.max(0, Math.round((salaryDate - today) / 86400000));
}

// ---- Home-screen running line (ticker) ----
export const TICKER_DEFAULT_TAIL = {
  bn: "আজকের কাজ সেভ করতে ভুলবেন না!",
  en: "Don't forget to log today's work!",
};
export const TICKER_MAX_TEXT = 160;
const TICKER_MONTHS_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

// Owner text from the admin panel is shown as plain text only.
export const cleanTickerText = (value) =>
  String(value ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, TICKER_MAX_TEXT);

// The pieces of the running line. Only <b> markers are used for emphasis.
// `remote` (optional, set in the admin panel): { text, pay, holiday }.
// `bnDigits` follows the user's "Bengali digits" setting, like every other number on the screen.
export function tickerParts({ today = new Date(), payDay = 7, lang = "bn", bnDigits = false, remote = null } = {}) {
  const en = lang === "en";
  const n = (value) => (!en && bnDigits ? toBnDigits(value) : String(value));
  const parts = [];

  if (!remote || remote.pay !== false) {
    const days = getPaydayCountdown(today, payDay);
    if (days === 0) parts.push(en ? "<b>Payday is today</b>!" : "আজ <b>বেতনের দিন</b>!");
    else if (days === 1) parts.push(en ? "Payday is <b>tomorrow</b>" : "<b>আগামীকাল</b> বেতনের দিন");
    else parts.push(en ? `Payday in <b>${days} days</b>` : `বেতনের আর <b>${n(days)} দিন</b> বাকি`);
  }

  if (!remote || remote.holiday !== false) {
    const h = getNextHoliday(today);
    if (h) {
      const name = en ? h.engName : h.bnName;
      const moon = h.lunar ? (en ? "subject to moon sighting" : "চাঁদ দেখা সাপেক্ষে") : "";
      const dateLabel = en ? h.dateStr : `${n(h.date.getDate())} ${TICKER_MONTHS_BN[h.date.getMonth()]}`;
      if (h.phase === "after") parts.push(en ? `<b>${name}</b> holiday continues` : `<b>${name}</b>-এর ছুটি চলছে`);
      else if (h.diff === 0) parts.push(en ? `Today is <b>${name}</b>!` : `আজ <b>${name}</b>!`);
      else if (h.diff === 1) parts.push((en ? `<b>${name}</b> is tomorrow` : `আগামীকাল <b>${name}</b>`) + (moon ? ` (${moon})` : ""));
      else parts.push(en
        ? `${name} in <b>${h.diff} days</b> (${dateLabel}${moon ? `, ${moon}` : ""})`
        : `${name} আর <b>${n(h.diff)} দিন</b> পরে (${dateLabel}${moon ? `, ${moon}` : ""})`);
    }
  }

  parts.push(cleanTickerText(remote && remote.text) || (en ? TICKER_DEFAULT_TAIL.en : TICKER_DEFAULT_TAIL.bn));
  return parts;
}

export const buildTickerText = (options) => tickerParts(options).join(" • ");

// Dynamic Eid-ul-Azha greeting window covering both 2026 & 2027.
export function isEidAzhaSeason(inputDate = new Date()) {
  const today = new Date(inputDate.getFullYear(), inputDate.getMonth(), inputDate.getDate());
  const y = today.getFullYear();
  if (y === 2026) {
    return today >= new Date(2026, 4, 22) && today <= new Date(2026, 4, 31);
  }
  if (y === 2027) {
    return today >= new Date(2027, 4, 11) && today <= new Date(2027, 4, 22);
  }
  return false;
}

export const DEFAULT_PRAYERS_DHAKA = {
  Fajr: "5:12 AM",
  Dhuhr: "11:53 AM",
  Asr: "3:38 PM",
  Maghrib: "5:14 PM",
  Isha: "6:35 PM",
  isLive: false,
};

export const PAY_FIELDS = [
  "gross", "basic", "house", "medical", "transport", "food", "allowance",
  "bonus", "hourlyRate", "salaryStructure",
];

export const pickPay = (settings) => Object.fromEntries(PAY_FIELDS.map((k) => [k, settings[k]]));

// Returns the settings that were in force in a "YYYY-MM" month.
export function settingsForMonth(settings, month) {
  const history = Array.isArray(settings.salaryHistory) ? settings.salaryHistory : [];
  let match = null;
  for (const record of history) {
    if (record && typeof record.from === "string" && record.from <= month && (!match || record.from >= match.from)) {
      match = record;
    }
  }
  return match ? { ...settings, ...match } : settings;
}

// Adds or updates a salary record effective from `from` ("YYYY-MM") WITHOUT deleting future records.
export function withNewSalary(settings, pay, from) {
  const base = Array.isArray(settings.salaryHistory) && settings.salaryHistory.length > 0
    ? settings.salaryHistory
    : [{ from: "0000-00", ...pickPay(settings) }];

  const kept = base.filter((r) => r && typeof r.from === "string" && r.from !== from);
  const history = [...kept, { from, ...pay }].sort((a, b) => a.from.localeCompare(b.from));

  // Active top-level settings reflect the latest effective entry (so historical edits don't overwrite a newer future wage).
  const latest = history[history.length - 1];
  const latestPay = pickPay(latest);

  return { ...settings, ...latestPay, salaryHistory: history };
}

export function calculateEntry(entry, settings) {
  const date = String(entry.date || "");
  const s = settingsForMonth(settings, date.slice(0, 7));
  const result = { ot: 0, otPay: 0, tiffin: 0, night: 0, friday: 0, other: 0, deduction: 0, holiday: null, multiplier: 1, total: 0 };

  if (entry.type === "advance" || entry.type === "deduction") {
    result.deduction = Math.abs(num(entry.amount));
    result.total = -result.deduction;
    return result;
  }

  if (entry.type && entry.type !== "work") {
    result.other = num(entry.amount);
  } else {
    const [y, m, d] = date.split("-").map(Number);
    result.holiday = Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)
      ? getHoliday(new Date(y, m - 1, d))
      : null;
    // v3.6.3: holiday OT uses the same OT rate as every other day. Any old saved
    // holidayMultiplier setting is ignored; extra factory pay is added as a separate bill.
    result.multiplier = 1;
    result.ot = num(entry.ot);
    result.otPay = result.ot * num(s.hourlyRate) * result.multiplier;
    result.tiffin = entry.tiffin ? num(s.tiffinRate, 30) : 0;
    result.night = entry.night ? num(s.nightRate, 50) : 0;
    result.friday = num(entry.friday);
  }
  result.total = result.otPay + result.tiffin + result.night + result.friday + result.other;
  return result;
}

// Totals for one "YYYY-MM" month, or for every entry (without salary) when month is "all".
export function calculateMonth(entries, settings, month) {
  const t = { totalHrs: 0, otEarnings: 0, tiffinAmt: 0, nightAmt: 0, tiffinCount: 0, nightCount: 0, other: 0, deductions: 0, fixedMonthly: 0, grossTotal: 0, grandTotal: 0 };
  for (const entry of entries) {
    if (!entry.date || (month !== "all" && !entry.date.startsWith(month))) continue;
    const r = calculateEntry(entry, settings);
    t.totalHrs += r.ot;
    t.otEarnings += r.otPay + r.friday;
    t.tiffinAmt += r.tiffin;
    t.nightAmt += r.night;
    t.other += r.other;
    t.deductions += r.deduction || 0;
    if (r.tiffin || (entry.tiffin && (!entry.type || entry.type === "work"))) t.tiffinCount++;
    if (r.night || (entry.night && (!entry.type || entry.type === "work"))) t.nightCount++;
  }
  if (month !== "all") {
    const s = settingsForMonth(settings, month);
    t.fixedMonthly = num(s.gross) + num(s.bonus);
  }
  t.grossTotal = t.fixedMonthly + t.otEarnings + t.tiffinAmt + t.nightAmt + t.other;
  t.grandTotal = Math.max(0, t.grossTotal - t.deductions);
  return t;
}

// Punch-In / Punch-Out → Overtime hours (supports overnight night shifts cleanly).
export function calculatePunchOt({ punchIn = "", punchOut = "", breakMinutes = 60, regularHours = 8 } = {}) {
  const parseHM = (str) => {
    if (typeof str !== "string" || !/^\d{1,2}:\d{2}$/.test(str.trim())) return null;
    const [h, m] = str.trim().split(":").map(Number);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  };
  const start = parseHM(punchIn);
  const end = parseHM(punchOut);
  if (start === null || end === null) return { totalWorkedHours: 0, otHours: 0, isOvernight: false, valid: false };
  const isOvernight = end < start;
  const spanMinutes = isOvernight ? end + 1440 - start : end - start;
  const netMinutes = Math.max(0, spanMinutes - Math.max(0, num(breakMinutes, 0)));
  const totalWorkedHours = Number((netMinutes / 60).toFixed(2));
  const otHours = Number(Math.max(0, totalWorkedHours - Math.max(0, num(regularHours, 8))).toFixed(2));
  return { totalWorkedHours, otHours, isOvernight, valid: true };
}

// Compare factory pay slip against app's expected net take-home pay.
export function comparePaySlip({ expectedNet = 0, actualSlip = 0 } = {}) {
  const exp = Math.round(num(expectedNet, 0));
  const act = Math.round(num(actualSlip, 0));
  const diff = act - exp;
  const status = Math.abs(diff) <= 1 ? "match" : diff < 0 ? "short" : "extra";
  return { expectedNet: exp, actualSlip: act, diff, status };
}

// Lightweight deterministic salted digest for offline 4-digit PIN lock (works on HTTP + HTTPS + WebView).
export async function hashPin(pin, salt = "my-ot-bd-v35") {
  const text = `${salt}:${String(pin || "")}`;
  if (typeof globalThis.crypto?.subtle?.digest === "function" && typeof TextEncoder !== "undefined") {
    try {
      const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      return "sha256:" + Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch {}
  }
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return "fb:" + (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

// Convert integer Taka amount to English words (Indian numbering: Thousand, Lakh, Crore).
const ONES_EN = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS_EN = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below1000En(n) {
  let out = "";
  if (n >= 100) {
    out += ONES_EN[Math.floor(n / 100)] + " Hundred";
    n %= 100;
    if (n > 0) out += " ";
  }
  if (n >= 20) {
    out += TENS_EN[Math.floor(n / 10)];
    if (n % 10 > 0) out += " " + ONES_EN[n % 10];
  } else if (n > 0) {
    out += ONES_EN[n];
  }
  return out;
}

export function numberToWordsEn(amount) {
  let n = Math.max(0, Math.round(num(amount)));
  if (n === 0) return "Zero Taka Only";
  const parts = [];
  if (n >= 10000000) { parts.push(below1000En(Math.floor(n / 10000000)) + " Crore"); n %= 10000000; }
  if (n >= 100000) { parts.push(below1000En(Math.floor(n / 100000)) + " Lakh"); n %= 100000; }
  if (n >= 1000) { parts.push(below1000En(Math.floor(n / 1000)) + " Thousand"); n %= 1000; }
  if (n > 0) parts.push(below1000En(n));
  return `${parts.join(" ")} Taka Only`;
}

// Convert integer Taka amount to Bangla words (Indian/BD numbering: হাজার, লক্ষ, কোটি).
const BN_WORDS_0_99 = [
  "শূন্য", "এক", "দুই", "তিন", "চার", "পাঁচ", "ছয়", "সাত", "আট", "নয়",
  "দশ", "এগারো", "বারো", "তেরো", "চৌদ্দ", "পনেরো", "ষোল", "সতেরো", "আঠারো", "উনিশ",
  "বিশ", "একুশ", "বাইশ", "তেইশ", "চব্বিশ", "পঁচিশ", "ছাব্বিশ", "সাতাশ", "আটাশ", "ঊনত্রিশ",
  "ত্রিশ", "একত্রিশ", "বত্রিশ", "তেত্রিশ", "চৌত্রিশ", "পঁয়ত্রিশ", "ছত্রিশ", "সাঁইত্রিশ", "আটত্রিশ", "ঊনচল্লিশ",
  "চল্লিশ", "একচল্লিশ", "বিয়াল্লিশ", "তেতাল্লিশ", "চুয়াল্লিশ", "পঁয়তাল্লিশ", "ছেচল্লিশ", "সাতচল্লিশ", "আটচল্লিশ", "ঊনপঞ্চাশ",
  "পঞ্চাশ", "একান্ন", "বায়ান্ন", "তিপ্পান্ন", "চুয়ান্ন", "পঞ্চান্ন", "ছাপ্পান্ন", "সাতান্ন", "আটান্ন", "ঊনষাট",
  "ষাট", "একষট্টি", "বাষট্টি", "তেষট্টি", "চৌষট্টি", "পঁয়ষট্টি", "ছেষট্টি", "সাতষট্টি", "আটষট্টি", "ঊনসত্তর",
  "সত্তর", "একাত্তর", "বাহাত্তর", "তিয়াত্তর", "চুয়াত্তর", "পঁচাত্তর", "ছিয়াত্তর", "সাতাত্তর", "আটাত্তর", "ঊনআশি",
  "আশি", "একাশি", "বিরাশি", "তিরাশি", "চুরাশি", "পঁচাশি", "ছিয়াশি", "সাতাশি", "আটাশি", "ঊননব্বই",
  "নব্বই", "একানব্বই", "বিরানব্বই", "তিরানব্বই", "চুরানব্বই", "পঁচানব্বই", "ছিয়ানব্বই", "সাতানব্বই", "আটানব্বই", "নিরানব্বই",
];

function below1000Bn(n) {
  const parts = [];
  if (n >= 100) { parts.push(`${BN_WORDS_0_99[Math.floor(n / 100)]} শত`); n %= 100; }
  if (n > 0) parts.push(BN_WORDS_0_99[n]);
  return parts.join(" ");
}

export function numberToWordsBn(amount) {
  let n = Math.max(0, Math.round(num(amount)));
  if (n === 0) return "শূন্য টাকা মাত্র";
  const parts = [];
  if (n >= 10000000) { parts.push(`${below1000Bn(Math.floor(n / 10000000))} কোটি`); n %= 10000000; }
  if (n >= 100000) { parts.push(`${below1000Bn(Math.floor(n / 100000))} লক্ষ`); n %= 100000; }
  if (n >= 1000) { parts.push(`${below1000Bn(Math.floor(n / 1000))} হাজার`); n %= 1000; }
  if (n > 0) parts.push(below1000Bn(n));
  return `${parts.join(" ")} টাকা মাত্র`;
}

export const BN_MONTHS = ["বৈশাখ", "জ্যৈষ্ঠ", "আষাঢ়", "শ্রাবণ", "ভাদ্র", "আশ্বিন", "কার্তিক", "অগ্রহায়ণ", "পৌষ", "মাঘ", "ফাল্গুন", "চৈত্র"];

// Bangladesh calendar as revised in 2019: [Gregorian month, day] of the 1st of each Bangla month.
const BN_STARTS = [[3, 14], [4, 15], [5, 15], [6, 16], [7, 16], [8, 16], [9, 17], [10, 16], [11, 16], [0, 15], [1, 14], [2, 15]];

export function getBanglaDate(input) {
  const date = new Date(input.getFullYear(), input.getMonth(), input.getDate());
  let monthIndex = 0;
  let start = null;
  for (const year of [date.getFullYear() - 1, date.getFullYear()]) {
    BN_STARTS.forEach(([m, d], i) => {
      const candidate = new Date(year, m, d);
      if (candidate <= date && (!start || candidate > start)) { start = candidate; monthIndex = i; }
    });
  }
  const [nextM, nextD] = BN_STARTS[(monthIndex + 1) % 12];
  let end = new Date(start.getFullYear(), nextM, nextD);
  if (end <= start) end = new Date(start.getFullYear() + 1, nextM, nextD);
  const days = Math.round((end - start) / 86400000);
  const day = Math.round((date - start) / 86400000) + 1;
  const afterNewYear = date >= new Date(date.getFullYear(), 3, 14);
  return { day, monthIndex, year: date.getFullYear() - (afterNewYear ? 593 : 594), start, days };
}

export function formatDigits(value, useBn = false) {
  const str = String(value ?? "");
  return useBn ? toBnDigits(str) : str;
}

// Unique, collision-safe entry ID helper (used by Dashboard Quick Add and AddEntry).
export function makeEntryId(dateStr = "") {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${dateStr || "entry"}-${Date.now()}-${rand}`;
}

// Single source of truth for auto Tiffin/Night bill rules.
// Default BD factory rule: 0–3.99h = none | 4–6.99h = Tiffin only | 7h+ = Tiffin + Night.
export function getAutoBills(hours, settings = {}) {
  const h = num(hours, 0);
  const tiffinMin = Number.isFinite(Number(settings.tiffinMinHours)) ? Math.max(0, Number(settings.tiffinMinHours)) : 4;
  const nightMin = Number.isFinite(Number(settings.nightMinHours)) ? Math.max(0, Number(settings.nightMinHours)) : 7;
  return {
    tiffin: h >= tiffinMin,
    night: h >= nightMin,
  };
}

const PRAYER_ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

// Parse HH:MM (24h) or "HH:MM AM/PM" into minutes since midnight.
function parsePrayerMinutes(raw) {
  if (!raw || typeof raw !== "string") return null;
  const clean = raw.trim().replace(/\s*\([^)]*\)\s*/g, "");
  const m12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (m12) {
    let h = parseInt(m12[1], 10);
    const min = parseInt(m12[2], 10);
    const ap = m12[3].toUpperCase();
    if (ap === "PM" && h < 12) h += 12;
    if (ap === "AM" && h === 12) h = 0;
    return h * 60 + min;
  }
  const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
  return null;
}

export function getNextPrayerKey(prayers, nowDate = new Date()) {
  if (!prayers || typeof prayers !== "object") return "Fajr";
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  for (const key of PRAYER_ORDER) {
    const mins = parsePrayerMinutes(prayers[key]);
    if (mins !== null && mins > nowMin) return key;
  }
  return "Fajr";
}

function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replaceAll('"', '""')}"`;
}

export function entriesToCsv(entries, settings) {
  const header = [
    "Date", "Type", "OT Hours", "Multiplier", "OT Pay (BDT)",
    "Tiffin", "Tiffin Bill", "Night", "Night Bill", "Friday Bill", "Other Amount", "Deduction (BDT)", "Entry Total (BDT)",
  ];
  const sorted = [...entries].sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  const rows = [header.map(csvCell).join(",")];
  for (const entry of sorted) {
    const calc = calculateEntry(entry, settings);
    const type = entry.type || "work";
    const isWork = type === "work";
    const isDed = type === "advance" || type === "deduction";
    rows.push([
      entry.date || "",
      type,
      isWork ? num(entry.ot) : 0,
      isWork ? calc.multiplier : 1,
      Math.round(calc.otPay),
      isWork && calc.tiffin ? "Yes" : "No",
      Math.round(calc.tiffin),
      isWork && calc.night ? "Yes" : "No",
      Math.round(calc.night),
      isWork ? Math.round(num(entry.friday)) : 0,
      !isWork && !isDed ? Math.round(num(entry.amount)) : 0,
      isDed ? Math.round(calc.deduction) : 0,
      Math.round(calc.total),
    ].map(csvCell).join(","));
  }
  return "\uFEFF" + rows.join("\r\n");
}
