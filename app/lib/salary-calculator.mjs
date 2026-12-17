/**
 * My Overtime BD - Central Salary Calculation Engine
 *
 * Independent of React and UI.
 * Covers:
 * - Dec 12, 2026 Draft RMG Gazette (Schedule A: Grades 1-4 + Apprentice)
 * - 2023 Enacted RMG Gazette (legacy & backward comparison)
 * - Condition #4 (+৳2,000 minimum raise guarantee over 2023 gross)
 * - 5% annual basic increment projector
 * - Flexible manual salary breakdown
 */

const numberOrZero = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const nonNegative = (value) => Math.max(0, numberOrZero(value));

/**
 * Round monetary calculation results to two decimal places.
 */
export function roundMoney(value) {
  const number = numberOrZero(value);
  return Number(number.toFixed(2));
}

export const RMG_2026_ALLOWANCES = {
  medical: 1000,
  transport: 730,
  food: 1500,
  total: 3230, // 1000 + 730 + 1500
  houseRentRatio: 0.5,
  annualIncrementPct: 5,
  minRaiseGuarantee: 2000, // Condition #4
};

export const RMG_2023_ALLOWANCES = {
  medical: 750,
  transport: 450,
  food: 1250,
  total: 2450,
  houseRentRatio: 0.5,
  annualIncrementPct: 9,
};

/** Minimum gross wage per grade, Dec 12, 2026 Draft RMG Gazette. */
export const RMG_2026_GRADES = [
  { id: "g26-4", label: "গ্রেড ৪", labelEn: "Grade 4", roleBn: "সহকারী অপারেটর / হেলপার", gross: 17000, basic: 9180, house: 4590, medical: 1000, transport: 730, food: 1500, consolidated: false },
  { id: "g26-3", label: "গ্রেড ৩", labelEn: "Grade 3", roleBn: "জুনিয়র অপারেটর", gross: 19202, basic: 10648, house: 5324, medical: 1000, transport: 730, food: 1500, consolidated: false },
  { id: "g26-2", label: "গ্রেড ২", labelEn: "Grade 2", roleBn: "অপারেটর / দক্ষ", gross: 20000, basic: 11180, house: 5590, medical: 1000, transport: 730, food: 1500, consolidated: false },
  { id: "g26-1", label: "গ্রেড ১", labelEn: "Grade 1", roleBn: "সিনিয়র অপারেটর / প্যাটার্ন মাস্টার", gross: 21500, basic: 12180, house: 6090, medical: 1000, transport: 730, food: 1500, consolidated: false },
  { id: "g26-apprentice", label: "শিক্ষানবিশ", labelEn: "Apprentice", roleBn: "প্রশিক্ষণার্থী (৩ মাস)", gross: 13505, basic: 13505, house: 0, medical: 0, transport: 0, food: 0, consolidated: true },
];

/** Enacted 2023 RMG Gazette grades (for comparison & historical months). */
export const RMG_2023_GRADES = [
  { id: "g23-5", label: "গ্রেড ৫ (২০২৩)", labelEn: "Grade 5 (2023)", gross: 12500, basic: 6700, house: 3350, medical: 750, transport: 450, food: 1250, consolidated: false },
  { id: "g23-4", label: "গ্রেড ৪ (২০২৩)", labelEn: "Grade 4 (2023)", gross: 13025, basic: 7050, house: 3525, medical: 750, transport: 450, food: 1250, consolidated: false },
  { id: "g23-3", label: "গ্রেড ৩ (২০২৩)", labelEn: "Grade 3 (2023)", gross: 13550, basic: 7400, house: 3700, medical: 750, transport: 450, food: 1250, consolidated: false },
  { id: "g23-2", label: "গ্রেড ২ (২০২৩)", labelEn: "Grade 2 (2023)", gross: 14150, basic: 7800, house: 3900, medical: 750, transport: 450, food: 1250, consolidated: false },
  { id: "g23-1", label: "গ্রেড ১ (২০২৩)", labelEn: "Grade 1 (2023)", gross: 14750, basic: 8200, house: 4100, medical: 750, transport: 450, food: 1250, consolidated: false },
  { id: "g23-apprentice", label: "শিক্ষানবিশ (২০২৩)", labelEn: "Apprentice (2023)", gross: 9875, basic: 9875, house: 0, medical: 0, transport: 0, food: 0, consolidated: true },
];

/**
 * Legacy Gazette 2023 calculation.
 */
export function calculateGazette2023(grossSalary, options = {}) {
  const gross = nonNegative(grossSalary);
  const consolidated = Boolean(options.consolidated) || gross === 9875;

  if (consolidated) {
    return {
      mode: "gazette-2023",
      gross,
      basic: gross,
      house: 0,
      medical: 0,
      transport: 0,
      food: 0,
      allowance: 0,
      consolidated: true,
      hourlyRate: roundMoney((gross / 208) * 2),
    };
  }

  const medical = RMG_2023_ALLOWANCES.medical;
  const transport = RMG_2023_ALLOWANCES.transport;
  const food = RMG_2023_ALLOWANCES.food;
  const allowance = medical + transport + food;

  const core = Math.max(0, gross - allowance);
  const basic = Math.ceil(core / 1.5);
  const house = Math.round(core - basic);
  const hourlyRate = (basic / 208) * 2;

  return {
    mode: "gazette-2023",
    gross,
    basic,
    house,
    medical,
    transport,
    food,
    allowance,
    consolidated: false,
    hourlyRate: roundMoney(hourlyRate),
  };
}

/**
 * RMG structure effective from December 2026 Draft Gazette.
 * Medical = 1,000 | Transport = 730 | Food = 1,500 (Total ৳3,230)
 * House rent = 50% of basic.
 * Apprentice (৳13,505) is consolidated with zero split allowances.
 */
export function calculateRmg2026(grossSalary, options = {}) {
  const gross = nonNegative(grossSalary);
  const consolidated = Boolean(options.consolidated) || gross === 13505;

  if (consolidated) {
    return {
      mode: "rmg-2026",
      gross,
      basic: gross,
      house: 0,
      medical: 0,
      transport: 0,
      food: 0,
      allowance: 0,
      consolidated: true,
      hourlyRate: roundMoney((gross / 208) * 2),
    };
  }

  const medical = RMG_2026_ALLOWANCES.medical;
  const transport = RMG_2026_ALLOWANCES.transport;
  const food = RMG_2026_ALLOWANCES.food;
  const allowance = medical + transport + food;

  const core = Math.max(0, gross - allowance);
  const basic = Math.round(core / 1.5);
  const house = core - basic;

  return {
    mode: "rmg-2026",
    gross,
    basic,
    house,
    medical,
    transport,
    food,
    allowance,
    consolidated: false,
    hourlyRate: roundMoney((basic / 208) * 2),
  };
}

/**
 * Condition #4 (Dec 12, 2026 Draft RMG Gazette):
 * No existing worker may receive less than a ৳2,000 gross increase over their 2023 wage.
 * Guaranteed gross = max(gradeFloorGross, prev2023Gross + 2000).
 */
export function checkCondition4({ prev2023Gross, gradeFloorGross = 17000 } = {}) {
  const prev = nonNegative(prev2023Gross);
  const floor = nonNegative(gradeFloorGross);
  const minWithRaise = prev > 0 ? prev + RMG_2026_ALLOWANCES.minRaiseGuarantee : floor;
  const guaranteedGross = Math.max(floor, minWithRaise);
  const raiseFrom2023 = prev > 0 ? guaranteedGross - prev : 0;
  const triggeredByCondition4 = prev > 0 && minWithRaise > floor;

  return {
    prev2023Gross: prev,
    gradeFloorGross: floor,
    minWithRaise,
    guaranteedGross,
    raiseFrom2023,
    triggeredByCondition4,
    breakdown: calculateRmg2026(guaranteedGross),
  };
}

/**
 * Annual basic increment projector (default 5% compounding per Dec 2026 draft).
 * House rent stays 50% of basic; fixed allowances (৳3,230) stay constant for RMG 2026.
 */
export function calculateAnnualIncrement({ gross = 17000, pct = 5, years = 1, mode = "rmg-2026", consolidated = false } = {}) {
  const rate = nonNegative(pct) / 100;
  const steps = Math.max(1, Math.min(10, Math.floor(nonNegative(years) || 1)));
  const initial = mode === "gazette-2023"
    ? calculateGazette2023(gross, { consolidated })
    : calculateRmg2026(gross, { consolidated });

  const projections = [];
  let currentBasic = initial.basic;

  for (let y = 1; y <= steps; y++) {
    const nextBasic = Math.round(currentBasic * (1 + rate));
    const house = initial.consolidated ? 0 : Math.round(nextBasic * 0.5);
    const nextGross = nextBasic + house + initial.allowance;
    projections.push({
      year: y,
      basic: nextBasic,
      house,
      allowance: initial.allowance,
      gross: nextGross,
      increase: nextGross - (y === 1 ? initial.gross : projections[y - 2].gross),
      hourlyRate: roundMoney((nextBasic / 208) * 2),
    });
    currentBasic = nextBasic;
  }

  return {
    initial,
    pct: nonNegative(pct),
    years: steps,
    projections,
  };
}

/**
 * Flexible salary calculation.
 */
export function calculateFlexibleSalary(input = {}) {
  const basic = nonNegative(input.basic);
  const house = nonNegative(input.house);
  const medical = nonNegative(input.medical);
  const transport = nonNegative(input.transport);
  const food = nonNegative(input.food);
  const otherAllowance = nonNegative(input.otherAllowance);

  const gross = basic + house + medical + transport + food + otherAllowance;
  const divisor = nonNegative(input.monthlyHours) || 208;
  const multiplier = nonNegative(input.otMultiplier) || 2;

  const hourlyRate =
    numberOrZero(input.manualHourlyRate) > 0
      ? numberOrZero(input.manualHourlyRate)
      : (basic / divisor) * multiplier;

  return {
    mode: "flexible",
    gross,
    basic,
    house,
    medical,
    transport,
    food,
    otherAllowance,
    allowance: medical + transport + food + otherAllowance,
    monthlyHours: divisor,
    otMultiplier: multiplier,
    hourlyRate: roundMoney(hourlyRate),
  };
}

/**
 * Common entry point supporting rmg-2026, gazette-2023, and flexible modes.
 */
export function calculateSalaryBreakdown(input = {}) {
  if (input.mode === "rmg-2026") {
    return calculateRmg2026(input.gross, { consolidated: input.consolidated });
  }

  if (input.mode === "gazette-2023") {
    return calculateGazette2023(input.gross, { consolidated: input.consolidated });
  }

  if (input.mode === "flexible") {
    return calculateFlexibleSalary(input);
  }

  throw new Error(`Unsupported salary calculation mode: ${String(input.mode)}`);
}

/**
 * Calculate overtime earnings.
 */
export function calculateOvertimePay(hours, hourlyRate) {
  const overtimeHours = nonNegative(hours);
  const rate = roundMoney(nonNegative(hourlyRate));

  return {
    hours: overtimeHours,
    hourlyRate: rate,
    total: roundMoney(overtimeHours * rate),
  };
}

/**
 * Earned Leave (EL) reference estimator (Bangladesh Labour Act Sec 117):
 * Factory workers earn 1 day of paid annual leave per 18 days worked.
 */
export function calculateEarnedLeave({ workDays = 0, gross = 17000 } = {}) {
  const days = nonNegative(workDays);
  const earnedDays = Math.floor(days / 18);
  const dailyRate = roundMoney(nonNegative(gross) / 30);
  const encashmentAmount = Math.round(earnedDays * dailyRate);
  return { workDays: days, earnedDays, dailyRate, encashmentAmount };
}

/**
 * Maternity Leave reference estimator (Bangladesh Labour Act Sec 46):
 * 16 weeks (112 days): 8 weeks prenatal + 8 weeks postnatal paid at daily wage rate.
 */
export function calculateMaternityLeave({ gross = 17000, expectedDeliveryDate = "" } = {}) {
  const dailyRate = roundMoney(nonNegative(gross) / 30);
  const totalDays = 112;
  const prenatalDays = 56;
  const postnatalDays = 56;
  const estimatedBenefit = Math.round(dailyRate * totalDays);

  let startDate = "";
  let endDate = "";
  if (typeof expectedDeliveryDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(expectedDeliveryDate)) {
    const [y, m, d] = expectedDeliveryDate.split("-").map(Number);
    const edd = new Date(y, m - 1, d);
    const start = new Date(edd);
    start.setDate(edd.getDate() - prenatalDays);
    const end = new Date(edd);
    end.setDate(edd.getDate() + postnatalDays);
    const fmt = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    startDate = fmt(start);
    endDate = fmt(end);
  }

  return { totalDays, prenatalDays, postnatalDays, dailyRate, estimatedBenefit, startDate, endDate };
}

/**
 * Festival / Eid Bonus reference estimator.
 * Typical BD RMG policy: 100% of Basic after 12 months (or pro-rata / custom % under 12m).
 */
export function calculateFestivalBonus({ basic = 9180, serviceMonths = 12, customPct = null } = {}) {
  const b = nonNegative(basic);
  const months = nonNegative(serviceMonths);
  let pct = 0;
  if (customPct !== null && customPct !== undefined && customPct !== "") {
    pct = nonNegative(customPct);
  } else if (months >= 12) {
    pct = 100;
  } else if (months >= 6) {
    pct = 50;
  } else if (months >= 3) {
    pct = 25;
  }
  const bonusAmount = Math.round((b * pct) / 100);
  return { basic: b, serviceMonths: months, pct, bonusAmount };
}

/**
 * Final Settlement reference estimator (Bangladesh Labour Act — Resignation vs Termination).
 * - Resignation: <5 yrs = 0 service benefit; 5–9.99 yrs = 14 days basic/yr; 10+ yrs = 30 days basic/yr.
 * - Termination: 30 days basic/yr (if >=1 yr).
 * Plus remaining Earned Leave encashment (gross/30) and pending salary/OT.
 */
export function calculateFinalSettlement({
  basic = 9180,
  gross = 17000,
  yearsOfService = 0,
  remainingElDays = 0,
  pendingSalary = 0,
  mode = "resign",
} = {}) {
  const b = nonNegative(basic);
  const g = nonNegative(gross);
  const yrs = Math.floor(nonNegative(yearsOfService));
  const elDays = nonNegative(remainingElDays);
  const pending = nonNegative(pendingSalary);

  let daysPerYear = 0;
  if (mode === "termination") {
    daysPerYear = yrs >= 1 ? 30 : 0;
  } else {
    if (yrs >= 10) daysPerYear = 30;
    else if (yrs >= 5) daysPerYear = 14;
    else daysPerYear = 0;
  }

  const serviceBenefit = Math.round((b / 30) * daysPerYear * yrs);
  const elEncashment = Math.round((g / 30) * elDays);
  const totalSettlement = serviceBenefit + elEncashment + Math.round(pending);

  return { mode, yearsOfService: yrs, daysPerYear, serviceBenefit, elEncashment, pendingSalary: Math.round(pending), totalSettlement };
}
