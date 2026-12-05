export type TrackPaymentMethod =
  | "Cash"
  | "UPI"
  | "Debit Card"
  | "Credit Card"
  | "Net Banking"
  | "Other";

export type ClaimFlag = "Yes" | "No";

export type ClaimStatus = "" | "Applied" | "Approved" | "Rejected";

export type InvestmentPlan =
  | "Monthly"
  | "One time"
  | "Weekly"
  | "Quarterly"
  | "Yearly";

export type MaritalStatus = "Single" | "Married" | "Other";

export interface TrackCategoryConfig {
  id: string;
  name: string;
  monthlyBudget: number;
  salaryPercent: number; // e.g. 0.08 = 8%
}

export interface TrackExpense {
  id: string;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
  paymentMethod: TrackPaymentMethod | string;
  amount: number; // positive = spend, negative = refund
  from: string;
  to: string;
  claim: ClaimFlag;
  claimStatus: ClaimStatus;
  receiptFileName?: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  createdAt: number;
}

export interface TrackInvestment {
  id: string;
  name: string;
  category: string;
  amountPerPayment: number;
  plan: InvestmentPlan;
  startDate: string; // YYYY-MM-DD
  autoPay: boolean;
  createdAt: number;
}

export interface TrackProfile {
  fullName: string;
  dateOfBirth: string; // YYYY-MM-DD
  occupation: string;
  company: string;
  city: string;
  maritalStatus: MaritalStatus;
  dependents: number;
  salaryBank: string;
  monthlySalary: number;
}

export interface TrackSettings {
  currencySymbol: string;
  warningThreshold: number; // 0..1 (default 0.8 = 80%)
  categoryBudgetsEnabled?: boolean;
  categories: TrackCategoryConfig[];
  paymentMethods: TrackPaymentMethod[];
  savedPlaces: string[];
}

export interface TrackStoreState {
  version: number;
  viewAnchorDate: string; // YYYY-MM-DD inside the month being viewed
  expenses: TrackExpense[];
  investments: TrackInvestment[];
  profile: TrackProfile;
  settings: TrackSettings;
}

export const TRACK_STORAGE_KEY_PREFIX = "xperter.track.v1";

export const DEFAULT_PAYMENT_METHODS: TrackPaymentMethod[] = [
  "Cash",
  "UPI",
  "Debit Card",
  "Credit Card",
  "Net Banking",
  "Other",
];

export const DEFAULT_INVESTMENT_CATEGORIES = [
  "Mutual Fund",
  "Stocks",
  "Gold",
  "FD / RD",
  "PPF / NPS",
  "ETF",
  "Other",
] as const;

export const DEFAULT_CATEGORY_CONFIGS: TrackCategoryConfig[] = [
  { id: "food-dining", name: "Food & Dining", monthlyBudget: 0, salaryPercent: 0.08 },
  { id: "groceries", name: "Groceries", monthlyBudget: 0, salaryPercent: 0.1 },
  { id: "transport", name: "Transport", monthlyBudget: 0, salaryPercent: 0.04 },
  { id: "rent-housing", name: "Rent / Housing", monthlyBudget: 0, salaryPercent: 0.16 },
  { id: "utilities-bills", name: "Utilities & Bills", monthlyBudget: 0, salaryPercent: 0.04 },
  { id: "shopping", name: "Shopping", monthlyBudget: 0, salaryPercent: 0.06 },
  { id: "health", name: "Health", monthlyBudget: 0, salaryPercent: 0.03 },
  { id: "education", name: "Education", monthlyBudget: 0, salaryPercent: 0.04 },
  { id: "entertainment", name: "Entertainment", monthlyBudget: 0, salaryPercent: 0.03 },
  { id: "travel", name: "Travel", monthlyBudget: 0, salaryPercent: 0.04 },
  { id: "subscriptions", name: "Subscriptions", monthlyBudget: 0, salaryPercent: 0.016 },
  { id: "other", name: "Other", monthlyBudget: 0, salaryPercent: 0.03 },
];

export const DEFAULT_SAVED_PLACES: string[] = [
  "Erode Lakshmi Nagar Bye Pass 1",
  "KR Puram Railway Station",
  "Home",
  "Office",
];

export const DEFAULT_PROFILE: TrackProfile = {
  fullName: "",
  dateOfBirth: "",
  occupation: "",
  company: "",
  city: "",
  maritalStatus: "Single",
  dependents: 0,
  salaryBank: "",
  monthlySalary: 10000,
};

export const DEFAULT_SETTINGS: TrackSettings = {
  currencySymbol: "₹",
  warningThreshold: 0.8,
  categoryBudgetsEnabled: false,
  categories: DEFAULT_CATEGORY_CONFIGS.map((c) => ({ ...c })),
  paymentMethods: [...DEFAULT_PAYMENT_METHODS],
  savedPlaces: [...DEFAULT_SAVED_PLACES],
};

export const SEED_EXPENSES: TrackExpense[] = [
  {
    id: "exp-seed-01",
    date: "2026-11-17",
    category: "Travel",
    description: "Erode Lakshmi Nagar Bye Pass 1 to KR Puram Railway Station",
    paymentMethod: "UPI",
    amount: 839,
    from: "Erode Lakshmi Nagar Bye Pass 1",
    to: "KR Puram Railway Station",
    claim: "Yes",
    claimStatus: "Applied",
    createdAt: 1794873600000,
  },
  {
    id: "exp-seed-02",
    date: "2026-11-17",
    category: "Food & Dining",
    description: "Food Expense at Triaxis",
    paymentMethod: "UPI",
    amount: 274.05,
    from: "",
    to: "",
    claim: "Yes",
    claimStatus: "Applied",
    createdAt: 1794873660000,
  },
  {
    id: "exp-seed-03",
    date: "2026-11-17",
    category: "Travel",
    description: "KR Puram Railway Station to Triaxis Splendour",
    paymentMethod: "UPI",
    amount: 175,
    from: "KR Puram Railway Station",
    to: "Triaxis Splendour",
    claim: "No",
    claimStatus: "",
    createdAt: 1794873720000,
  },
  {
    id: "exp-seed-04",
    date: "2026-11-19",
    category: "Travel",
    description: "PES University",
    paymentMethod: "UPI",
    amount: 353,
    from: "Triaxis Splendour",
    to: "PES University",
    claim: "No",
    claimStatus: "",
    createdAt: 1795046400000,
  },
  {
    id: "exp-seed-05",
    date: "2026-11-20",
    category: "Utilities & Bills",
    description: "Fab Liquid for washing cloths",
    paymentMethod: "UPI",
    amount: 78,
    from: "-",
    to: "-",
    claim: "No",
    claimStatus: "",
    createdAt: 1795132800000,
  },
  {
    id: "exp-seed-06",
    date: "2026-11-24",
    category: "Other",
    description: "Jagadeep sir marriage Contribution",
    paymentMethod: "UPI",
    amount: 300,
    from: "-",
    to: "-",
    claim: "No",
    claimStatus: "",
    createdAt: 1795478400000,
  },
  {
    id: "exp-seed-07",
    date: "2026-11-24",
    category: "Food & Dining",
    description: "Me and Jagan anna went for night dinner",
    paymentMethod: "UPI",
    amount: 200,
    from: "-",
    to: "-",
    claim: "No",
    claimStatus: "",
    createdAt: 1795478460000,
  },
  {
    id: "exp-seed-08",
    date: "2026-11-28",
    category: "Other",
    description: "Bought Decorative Small Box for my Amma and Appa at Dmart",
    paymentMethod: "UPI",
    amount: 70,
    from: "",
    to: "",
    claim: "No",
    claimStatus: "",
    createdAt: 1795824000000,
  },
  {
    id: "exp-seed-09",
    date: "2026-11-28",
    category: "Food & Dining",
    description: "Buy Breakfast from toing Plain Dosa, Set Dosa, Order Packing Charges",
    paymentMethod: "UPI",
    amount: 171,
    from: "-",
    to: "-",
    claim: "Yes",
    claimStatus: "Applied",
    createdAt: 1795824060000,
  },
  {
    id: "exp-seed-10",
    date: "2026-12-01",
    category: "Other",
    description: "Send 5K to Family",
    paymentMethod: "UPI",
    amount: 5000,
    from: "",
    to: "",
    claim: "No",
    claimStatus: "",
    createdAt: 1796083200000,
  },
  {
    id: "exp-seed-11",
    date: "2026-12-01",
    category: "Food & Dining",
    description: "Buy Coconut Oil, Lays, Frozen Dessert Cone Icecream",
    paymentMethod: "UPI",
    amount: 230,
    from: "",
    to: "",
    claim: "No",
    claimStatus: "",
    createdAt: 1796083260000,
  },
  {
    id: "exp-seed-12",
    date: "2026-12-01",
    category: "Food & Dining",
    description: "Buy Lal Andhra Murukku and A2B ButterMurukku Namkeen for Lokesh Anna",
    paymentMethod: "UPI",
    amount: 139,
    from: "",
    to: "",
    claim: "No",
    claimStatus: "",
    createdAt: 1796083320000,
  },
  {
    id: "exp-seed-13",
    date: "2026-12-01",
    category: "Food & Dining",
    description: "Buy lunch from WOW! China for Dinner",
    paymentMethod: "UPI",
    amount: 191.02,
    from: "",
    to: "",
    claim: "Yes",
    claimStatus: "Applied",
    createdAt: 1796083380000,
  },
];

export const SEED_INVESTMENTS: TrackInvestment[] = [
  {
    id: "inv-seed-01",
    name: "HDFC Nifty 50 Index Fund",
    category: "Mutual Fund",
    amountPerPayment: 1000,
    plan: "Monthly",
    startDate: "2026-11-11",
    autoPay: true,
    createdAt: 1794355200000,
  },
  {
    id: "inv-seed-02",
    name: "HDFC Nifty Smallcap 250",
    category: "Stocks",
    amountPerPayment: 200,
    plan: "One time",
    startDate: "2026-11-03",
    autoPay: false,
    createdAt: 1793664000000,
  },
  {
    id: "inv-seed-03",
    name: "Aura Gold",
    category: "Gold",
    amountPerPayment: 501,
    plan: "One time",
    startDate: "2026-11-03",
    autoPay: false,
    createdAt: 1793664060000,
  },
];

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(
  value: number,
  currencySymbol = "₹",
  options?: { showSign?: boolean; forceDecimals?: boolean },
): string {
  const rounded = roundCurrency(value);
  const abs = Math.abs(rounded);
  const hasFraction = Math.abs(abs - Math.round(abs)) > 0.001;
  const locale = currencySymbol === "₹" ? "en-IN" : "en-US";
  const formattedNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits: options?.forceDecimals ? 2 : hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);

  const sign =
    rounded < 0 ? "-" : options?.showSign && rounded > 0 ? "+" : "";
  return `${sign}${currencySymbol}${formattedNumber}`;
}

export function formatPercent(ratio: number | null, decimals = 1): string {
  if (ratio === null || !Number.isFinite(ratio)) return "—";
  const pct = roundCurrency(ratio * 100);
  return `${pct.toFixed(decimals).replace(/\.0$/, "")}%`;
}

export interface IsoDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function parseIsoDate(iso: string): IsoDateParts | null {
  const trimmed = iso.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1
  ) {
    return null;
  }
  const maxDay = getDaysInMonth(year, month);
  if (day > maxDay) return null;
  return { year, month, day };
}

/**
 * Parses either YYYY-MM-DD or Excel-style DD-MMM-YYYY (e.g. 15-Oct-2026 / 03-Dec-2026)
 * into a validated YYYY-MM-DD ISO string.
 */
export function parseFlexibleDateToIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (parseIsoDate(trimmed)) return trimmed;

  const ymdSlash = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
  if (ymdSlash) {
    const candidate = toIsoDate(Number(ymdSlash[1]), Number(ymdSlash[2]), Number(ymdSlash[3]));
    return parseIsoDate(candidate) ? candidate : null;
  }

  const dmyNum = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/.exec(trimmed);
  if (dmyNum) {
    const first = Number(dmyNum[1]);
    const second = Number(dmyNum[2]);
    const yearRaw = dmyNum[3] ?? "";
    const year = yearRaw.length === 2 ? 2000 + Number(yearRaw) : Number(yearRaw);
    // Prefer DD-MM-YYYY (global/Indian standard), falling back to MM-DD-YYYY if second > 12
    const candidate =
      second > 12 && first <= 12
        ? toIsoDate(year, first, second)
        : toIsoDate(year, second, first);
    return parseIsoDate(candidate) ? candidate : null;
  }

  const dmyText = /^(\d{1,2})[-/\s]([A-Za-z]{3,9})[-/\s](\d{2,4})$/.exec(trimmed);
  if (dmyText) {
    const day = Number(dmyText[1]);
    const monToken = (dmyText[2] ?? "").slice(0, 3).toLowerCase();
    const yearRaw = dmyText[3] ?? "";
    const year = yearRaw.length === 2 ? 2000 + Number(yearRaw) : Number(yearRaw);
    const monthIdx = [
      "jan",
      "feb",
      "mar",
      "apr",
      "may",
      "jun",
      "jul",
      "aug",
      "sep",
      "oct",
      "nov",
      "dec",
    ].indexOf(monToken);
    if (monthIdx !== -1 && Number.isInteger(year) && Number.isInteger(day)) {
      const candidate = toIsoDate(year, monthIdx + 1, day);
      return parseIsoDate(candidate) ? candidate : null;
    }
  }

  return null;
}

export function toIsoDate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayIso(now = new Date()): string {
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const LONG_WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export function getMonthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1] ?? "Month"} ${year}`;
}

export function formatReadableDate(iso: string): string {
  const parts = parseIsoDate(iso);
  if (!parts) return iso;
  const weekdayIdx = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  const wd = LONG_WEEKDAYS[weekdayIdx] ?? "";
  const sm = SHORT_MONTH_NAMES[parts.month - 1] ?? "";
  return `${wd}, ${String(parts.day).padStart(2, "0")} ${sm} ${parts.year}`;
}

export function getShortWeekday(year: number, month: number, day: number): string {
  const weekdayIdx = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return SHORT_WEEKDAYS[weekdayIdx] ?? "";
}

export function shiftMonthIso(anchorIso: string, deltaMonths: number): string {
  const parsed = parseIsoDate(anchorIso) ?? parseIsoDate(getTodayIso())!;
  const zeroBasedMonth = parsed.year * 12 + (parsed.month - 1) + deltaMonths;
  const nextYear = Math.floor(zeroBasedMonth / 12);
  const nextMonth = ((zeroBasedMonth % 12) + 12) % 12 + 1;
  const maxDay = getDaysInMonth(nextYear, nextMonth);
  return toIsoDate(nextYear, nextMonth, Math.min(parsed.day, maxDay));
}

export function getMonSunWeekRange(anchorIso: string): {
  startIso: string;
  endIso: string;
} {
  const parsed = parseIsoDate(anchorIso) ?? parseIsoDate(getTodayIso())!;
  const utc = Date.UTC(parsed.year, parsed.month - 1, parsed.day);
  const dayOfWeek = new Date(utc).getUTCDay(); // 0=Sun..6=Sat
  const offsetToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monDate = new Date(utc + offsetToMon * 86400000);
  const sunDate = new Date(monDate.getTime() + 6 * 86400000);
  return {
    startIso: toIsoDate(
      monDate.getUTCFullYear(),
      monDate.getUTCMonth() + 1,
      monDate.getUTCDate(),
    ),
    endIso: toIsoDate(
      sunDate.getUTCFullYear(),
      sunDate.getUTCMonth() + 1,
      sunDate.getUTCDate(),
    ),
  };
}

export function calculateAgeFromDob(dobIso: string, todayIso = getTodayIso()): number | null {
  const dob = parseIsoDate(dobIso);
  const today = parseIsoDate(todayIso);
  if (!dob || !today) return null;
  let age = today.year - dob.year;
  if (
    today.month < dob.month ||
    (today.month === dob.month && today.day < dob.day)
  ) {
    age -= 1;
  }
  return Math.max(0, age);
}

export function getInvestmentDatesInMonth(
  investment: TrackInvestment,
  year: number,
  month: number,
): string[] {
  const start = parseIsoDate(investment.startDate);
  if (!start) return [];

  if (year < start.year || (year === start.year && month < start.month)) {
    return [];
  }

  const daysInMonth = getDaysInMonth(year, month);

  switch (investment.plan) {
    case "One time":
      return start.year === year && start.month === month ? [investment.startDate] : [];
    case "Monthly":
      return [toIsoDate(year, month, Math.min(start.day, daysInMonth))];
    case "Quarterly": {
      const monthsDiff = (year - start.year) * 12 + (month - start.month);
      return monthsDiff >= 0 && monthsDiff % 3 === 0
        ? [toIsoDate(year, month, Math.min(start.day, daysInMonth))]
        : [];
    }
    case "Yearly":
      return year >= start.year && month === start.month
        ? [toIsoDate(year, month, Math.min(start.day, daysInMonth))]
        : [];
    case "Weekly": {
      const monthStartMs = Date.UTC(year, month - 1, 1);
      const monthEndMs = Date.UTC(year, month - 1, daysInMonth);
      let cursorMs = Date.UTC(start.year, start.month - 1, start.day);
      if (cursorMs < monthStartMs) {
        const weekMs = 7 * 86400000;
        const weeksToSkip = Math.floor((monthStartMs - cursorMs) / weekMs);
        cursorMs += weeksToSkip * weekMs;
        while (cursorMs < monthStartMs) {
          cursorMs += weekMs;
        }
      }
      const dates: string[] = [];
      while (cursorMs <= monthEndMs) {
        const d = new Date(cursorMs);
        dates.push(
          toIsoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()),
        );
        cursorMs += 7 * 86400000;
      }
      return dates;
    }
    default:
      return [];
  }
}

export type CategoryBudgetStatus = "No budget" | "On track" | "Warning" | "Over budget";

export interface CategoryBreakdownRow {
  id: string;
  name: string;
  monthlyBudget: number;
  salaryPercent: number;
  spent: number;
  remaining: number;
  usedRatio: number | null;
  status: CategoryBudgetStatus;
  transactionCount: number;
}

export interface PaymentMethodRow {
  method: string;
  spent: number;
  shareOfMonth: number;
  transactionCount: number;
}

export interface CashFlowRow {
  key: string;
  label: string;
  planned: number;
  actual: number;
  difference: number;
  isPercent?: boolean;
}

export interface ClaimsSummary {
  markedAmount: number;
  markedCount: number;
  appliedAmount: number;
  appliedCount: number;
  approvedAmount: number;
  approvedCount: number;
  rejectedAmount: number;
  rejectedCount: number;
  unsetAmount: number;
  unsetCount: number;
  netAfterApprovedClaims: number;
}

export interface InvestmentMonthRow {
  investment: TrackInvestment;
  paymentDates: string[];
  paymentsThisMonth: number;
  deductedThisMonth: number;
}

export interface DailySpendingRow {
  date: string;
  dayNumber: number;
  dayShort: string;
  isToday: boolean;
  spent: number;
  cumulativeSpent: number;
  budgetPace: number;
  invested: number;
  cumulativeInvested: number;
  balanceLeft: number;
  transactions: TrackExpense[];
}

export interface TrackDashboardSnapshot {
  year: number;
  month: number;
  monthLabel: string;
  monthStartIso: string;
  monthEndIso: string;
  todayIso: string;
  daysInMonth: number;
  daysElapsed: number;
  isCurrentMonth: boolean;
  isPastMonth: boolean;
  isFutureMonth: boolean;

  todaySpent: number;
  weekSpent: number;
  weekStartIso: string;
  weekEndIso: string;
  monthSpent: number;
  totalMonthlyBudget: number;
  budgetRemaining: number;
  budgetUsedRatio: number | null;
  avgPerDay: number;
  dailyBudgetAllowance: number;
  projectedMonthEnd: number;
  topCategory: string | null;
  topCategorySpent: number;
  transactionCount: number;
  uncategorizedSpent: number;

  monthExpenses: TrackExpense[];
  categoryBreakdown: CategoryBreakdownRow[];
  paymentMethodBreakdown: PaymentMethodRow[];
  cashFlowRows: CashFlowRow[];
  salary: number;
  plannedAutoInvested: number;
  actualAutoInvested: number;
  availableAfterInvestments: number;
  savingsLeft: number;
  plannedSavingsLeft: number;
  plannedSavingsRate: number | null;
  actualSavingsRate: number | null;
  activeAutoPaymentsCount: number;
  investmentRows: InvestmentMonthRow[];
  claims: ClaimsSummary;
  dailyRows: DailySpendingRow[];
}

export function computeTrackDashboard(
  state: TrackStoreState,
  todayOverrideIso?: string,
): TrackDashboardSnapshot {
  const todayIso = parseIsoDate(todayOverrideIso ?? "")
    ? todayOverrideIso!
    : getTodayIso();
  const todayParts = parseIsoDate(todayIso)!;

  const anchorParts = parseIsoDate(state.viewAnchorDate) ?? todayParts;
  const year = anchorParts.year;
  const month = anchorParts.month;
  const daysInMonth = getDaysInMonth(year, month);
  const monthStartIso = toIsoDate(year, month, 1);
  const monthEndIso = toIsoDate(year, month, daysInMonth);
  const monthLabel = getMonthLabel(year, month);

  const isCurrentMonth = year === todayParts.year && month === todayParts.month;
  const isPastMonth =
    year < todayParts.year || (year === todayParts.year && month < todayParts.month);
  const isFutureMonth = !isCurrentMonth && !isPastMonth;

  const daysElapsed = isCurrentMonth
    ? Math.min(todayParts.day, daysInMonth)
    : isPastMonth
      ? daysInMonth
      : 0;

  // Filter expenses belonging to the viewed month
  const monthExpenses = state.expenses
    .filter((exp) => exp.date >= monthStartIso && exp.date <= monthEndIso)
    .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt));

  const todaySpent = roundCurrency(
    state.expenses
      .filter((exp) => exp.date === todayIso)
      .reduce((sum, exp) => sum + exp.amount, 0),
  );

  const { startIso: weekStartIso, endIso: weekEndIso } = getMonSunWeekRange(todayIso);
  const weekSpent = roundCurrency(
    state.expenses
      .filter((exp) => exp.date >= weekStartIso && exp.date <= weekEndIso)
      .reduce((sum, exp) => sum + exp.amount, 0),
  );

  const monthSpent = roundCurrency(
    monthExpenses.reduce((sum, exp) => sum + exp.amount, 0),
  );

  const totalMonthlyBudget = roundCurrency(
    state.settings.categories.reduce((sum, cat) => sum + Math.max(0, cat.monthlyBudget), 0),
  );

  const budgetRemaining = roundCurrency(totalMonthlyBudget - monthSpent);
  const budgetUsedRatio =
    totalMonthlyBudget > 0 ? monthSpent / totalMonthlyBudget : null;

  const avgPerDay =
    daysElapsed > 0 ? roundCurrency(monthSpent / daysElapsed) : 0;

  const remainingDays = isCurrentMonth
    ? Math.max(1, daysInMonth - daysElapsed)
    : isFutureMonth
      ? daysInMonth
      : 0;

  const dailyBudgetAllowance =
    totalMonthlyBudget <= 0 || remainingDays <= 0
      ? 0
      : roundCurrency(Math.max(0, budgetRemaining) / remainingDays);

  const projectedMonthEnd = isPastMonth
    ? monthSpent
    : isFutureMonth
      ? 0
      : roundCurrency(avgPerDay * daysInMonth);

  // Category Breakdown
  const categoryNameSet = new Set(
    state.settings.categories.map((c) => c.name.toLowerCase()),
  );
  let uncategorizedSpent = 0;
  for (const exp of monthExpenses) {
    if (!exp.category.trim() || !categoryNameSet.has(exp.category.trim().toLowerCase())) {
      uncategorizedSpent += exp.amount;
    }
  }
  uncategorizedSpent = roundCurrency(uncategorizedSpent);

  const warningThreshold = Math.min(1, Math.max(0.1, state.settings.warningThreshold));

  const categoryBreakdown: CategoryBreakdownRow[] = state.settings.categories.map((cat) => {
    const matching = monthExpenses.filter(
      (exp) => exp.category.trim().toLowerCase() === cat.name.toLowerCase(),
    );
    const spent = roundCurrency(matching.reduce((s, e) => s + e.amount, 0));
    const budget = roundCurrency(Math.max(0, cat.monthlyBudget));
    const remaining = roundCurrency(budget - spent);
    const usedRatio = budget > 0 ? spent / budget : null;

    let status: CategoryBudgetStatus = "No budget";
    if (budget > 0 && usedRatio !== null) {
      if (spent > budget) {
        status = "Over budget";
      } else if (usedRatio >= warningThreshold) {
        status = "Warning";
      } else {
        status = "On track";
      }
    }

    return {
      id: cat.id,
      name: cat.name,
      monthlyBudget: budget,
      salaryPercent: cat.salaryPercent,
      spent,
      remaining,
      usedRatio,
      status,
      transactionCount: matching.length,
    };
  });

  // Top category (highest positive spend)
  let topCategory: string | null = null;
  let topCategorySpent = 0;
  for (const row of categoryBreakdown) {
    if (row.spent > topCategorySpent) {
      topCategorySpent = row.spent;
      topCategory = row.name;
    }
  }

  // Payment Method Breakdown
  const methodList = state.settings.paymentMethods.length
    ? state.settings.paymentMethods
    : DEFAULT_PAYMENT_METHODS;
  const knownMethodSet = new Set(methodList.map((m) => m.toLowerCase()));

  const paymentMethodBreakdown: PaymentMethodRow[] = methodList.map((method) => {
    const matching = monthExpenses.filter((exp) => {
      const m = exp.paymentMethod.trim().toLowerCase();
      if (method.toLowerCase() === "other" && (!m || !knownMethodSet.has(m))) {
        return true;
      }
      return m === method.toLowerCase();
    });
    const spent = roundCurrency(matching.reduce((s, e) => s + e.amount, 0));
    return {
      method,
      spent,
      shareOfMonth: monthSpent > 0 ? Math.max(0, spent) / monthSpent : 0,
      transactionCount: matching.length,
    };
  });

  // Investments for the viewed month
  const investmentRows: InvestmentMonthRow[] = state.investments.map((inv) => {
    const paymentDates = getInvestmentDatesInMonth(inv, year, month);
    const paymentsThisMonth = inv.autoPay ? paymentDates.length : 0;
    const deductedThisMonth = inv.autoPay
      ? roundCurrency(paymentsThisMonth * Math.max(0, inv.amountPerPayment))
      : 0;
    return {
      investment: inv,
      paymentDates,
      paymentsThisMonth,
      deductedThisMonth,
    };
  });

  const activeAutoPaymentsCount = state.investments.filter((i) => i.autoPay).length;
  const actualAutoInvested = roundCurrency(
    investmentRows.reduce((sum, r) => sum + r.deductedThisMonth, 0),
  );
  const plannedAutoInvested = actualAutoInvested;

  // Cash Flow
  const salary = roundCurrency(Math.max(0, state.profile.monthlySalary));
  const availablePlanned = roundCurrency(salary - plannedAutoInvested);
  const availableAfterInvestments = roundCurrency(salary - actualAutoInvested);
  const plannedSavingsLeft = roundCurrency(availablePlanned - totalMonthlyBudget);
  const savingsLeft = roundCurrency(availableAfterInvestments - monthSpent);
  const plannedSavingsRate = salary > 0 ? plannedSavingsLeft / salary : null;
  const actualSavingsRate = salary > 0 ? savingsLeft / salary : null;

  const cashFlowRows: CashFlowRow[] = [
    {
      key: "salary",
      label: "Salary (take-home)",
      planned: salary,
      actual: salary,
      difference: 0,
    },
    {
      key: "investments",
      label: "Investments (auto-deducted)",
      planned: plannedAutoInvested,
      actual: actualAutoInvested,
      difference: roundCurrency(actualAutoInvested - plannedAutoInvested),
    },
    {
      key: "available",
      label: "Available after investments",
      planned: availablePlanned,
      actual: availableAfterInvestments,
      difference: roundCurrency(availableAfterInvestments - availablePlanned),
    },
    {
      key: "expenses",
      label: "Expenses",
      planned: totalMonthlyBudget,
      actual: monthSpent,
      difference: roundCurrency(monthSpent - totalMonthlyBudget),
    },
    {
      key: "savings-left",
      label: "Savings left",
      planned: plannedSavingsLeft,
      actual: savingsLeft,
      difference: roundCurrency(savingsLeft - plannedSavingsLeft),
    },
    {
      key: "savings-rate",
      label: "Savings rate (% of salary)",
      planned: plannedSavingsRate ?? 0,
      actual: actualSavingsRate ?? 0,
      difference:
        plannedSavingsRate !== null && actualSavingsRate !== null
          ? actualSavingsRate - plannedSavingsRate
          : 0,
      isPercent: true,
    },
  ];

  // Company Claims
  const claimed = monthExpenses.filter((e) => e.claim === "Yes");
  const applied = claimed.filter((e) => e.claimStatus === "Applied");
  const approved = claimed.filter((e) => e.claimStatus === "Approved");
  const rejected = claimed.filter((e) => e.claimStatus === "Rejected");
  const unset = claimed.filter((e) => !e.claimStatus);

  const sumAmounts = (items: TrackExpense[]) =>
    roundCurrency(items.reduce((s, e) => s + e.amount, 0));

  const approvedAmount = sumAmounts(approved);
  const claims: ClaimsSummary = {
    markedAmount: sumAmounts(claimed),
    markedCount: claimed.length,
    appliedAmount: sumAmounts(applied),
    appliedCount: applied.length,
    approvedAmount,
    approvedCount: approved.length,
    rejectedAmount: sumAmounts(rejected),
    rejectedCount: rejected.length,
    unsetAmount: sumAmounts(unset),
    unsetCount: unset.length,
    netAfterApprovedClaims: roundCurrency(monthSpent - approvedAmount),
  };

  // Daily Spending Table (1..daysInMonth)
  const expensesByDate = new Map<string, TrackExpense[]>();
  for (const exp of monthExpenses) {
    const existing = expensesByDate.get(exp.date);
    if (existing) {
      existing.push(exp);
    } else {
      expensesByDate.set(exp.date, [exp]);
    }
  }

  const investedByDate = new Map<string, number>();
  for (const row of investmentRows) {
    if (!row.investment.autoPay) continue;
    for (const dIso of row.paymentDates) {
      investedByDate.set(
        dIso,
        roundCurrency((investedByDate.get(dIso) ?? 0) + Math.max(0, row.investment.amountPerPayment)),
      );
    }
  }

  let cumulativeSpent = 0;
  let cumulativeInvested = 0;
  const dailyRows: DailySpendingRow[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const date = toIsoDate(year, month, d);
    const dayTransactions = expensesByDate.get(date) ?? [];
    const spent = roundCurrency(dayTransactions.reduce((s, e) => s + e.amount, 0));
    const invested = investedByDate.get(date) ?? 0;

    cumulativeSpent = roundCurrency(cumulativeSpent + spent);
    cumulativeInvested = roundCurrency(cumulativeInvested + invested);

    const budgetPace =
      totalMonthlyBudget > 0
        ? roundCurrency((totalMonthlyBudget / daysInMonth) * d)
        : 0;
    const balanceLeft = roundCurrency(
      salary - cumulativeSpent - cumulativeInvested,
    );

    dailyRows.push({
      date,
      dayNumber: d,
      dayShort: getShortWeekday(year, month, d),
      isToday: date === todayIso,
      spent,
      cumulativeSpent,
      budgetPace,
      invested,
      cumulativeInvested,
      balanceLeft,
      transactions: dayTransactions,
    });
  }

  return {
    year,
    month,
    monthLabel,
    monthStartIso,
    monthEndIso,
    todayIso,
    daysInMonth,
    daysElapsed,
    isCurrentMonth,
    isPastMonth,
    isFutureMonth,
    todaySpent,
    weekSpent,
    weekStartIso,
    weekEndIso,
    monthSpent,
    totalMonthlyBudget,
    budgetRemaining,
    budgetUsedRatio,
    avgPerDay,
    dailyBudgetAllowance,
    projectedMonthEnd,
    topCategory,
    topCategorySpent,
    transactionCount: monthExpenses.length,
    uncategorizedSpent,
    monthExpenses,
    categoryBreakdown,
    paymentMethodBreakdown,
    cashFlowRows,
    salary,
    plannedAutoInvested,
    actualAutoInvested,
    availableAfterInvestments,
    savingsLeft,
    plannedSavingsLeft,
    plannedSavingsRate,
    actualSavingsRate,
    activeAutoPaymentsCount,
    investmentRows,
    claims,
    dailyRows,
  };
}

export function createDefaultTrackState(todayOverrideIso?: string): TrackStoreState {
  const today = parseIsoDate(todayOverrideIso ?? "") ? todayOverrideIso! : getTodayIso();
  const todayInSeedWindow =
    today.startsWith("2026-11-") || today.startsWith("2026-12-");
  const defaultAnchor = todayOverrideIso
    ? today
    : todayInSeedWindow
      ? today
      : "2026-12-03";
  return {
    version: 1,
    viewAnchorDate: defaultAnchor,
    expenses: SEED_EXPENSES.map((e) => ({ ...e })),
    investments: SEED_INVESTMENTS.map((i) => ({ ...i })),
    profile: { ...DEFAULT_PROFILE },
    settings: {
      ...DEFAULT_SETTINGS,
      categories: DEFAULT_CATEGORY_CONFIGS.map((c) => ({ ...c })),
      paymentMethods: [...DEFAULT_PAYMENT_METHODS],
      savedPlaces: [...DEFAULT_SAVED_PLACES],
    },
  };
}

export function createBlankTrackState(todayOverrideIso?: string): TrackStoreState {
  const today = parseIsoDate(todayOverrideIso ?? "") ? todayOverrideIso! : getTodayIso();
  return {
    version: 1,
    viewAnchorDate: today,
    expenses: [],
    investments: [],
    profile: {
      ...DEFAULT_PROFILE,
      fullName: "",
      occupation: "",
      company: "",
      city: "",
      salaryBank: "",
      dependents: 0,
      monthlySalary: 0,
    },
    settings: {
      ...DEFAULT_SETTINGS,
      categories: DEFAULT_CATEGORY_CONFIGS.map((c) => ({ ...c, monthlyBudget: 0 })),
      paymentMethods: [...DEFAULT_PAYMENT_METHODS],
      savedPlaces: [],
    },
  };
}

export function getTrackStorageKey(uid?: string | null): string {
  const cleanUid = uid?.trim();
  return cleanUid
    ? `${TRACK_STORAGE_KEY_PREFIX}:${cleanUid}`
    : `${TRACK_STORAGE_KEY_PREFIX}:guest`;
}

function sanitizeExpense(raw: unknown, idx: number): TrackExpense | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const date = typeof r["date"] === "string" && parseIsoDate(r["date"]) ? r["date"] : null;
  const amount = typeof r["amount"] === "number" && Number.isFinite(r["amount"]) ? roundCurrency(r["amount"]) : null;
  if (!date || amount === null) return null;

  const claim: ClaimFlag = r["claim"] === "Yes" ? "Yes" : "No";
  const rawStatus = typeof r["claimStatus"] === "string" ? r["claimStatus"] : "";
  const claimStatus: ClaimStatus =
    claim === "No"
      ? ""
      : rawStatus === "Applied" || rawStatus === "Approved" || rawStatus === "Rejected"
        ? rawStatus
        : "";

  return {
    id: typeof r["id"] === "string" && r["id"] ? r["id"] : `exp-restored-${idx}`,
    date,
    category: typeof r["category"] === "string" ? r["category"] : "Other",
    description: typeof r["description"] === "string" ? r["description"] : "",
    paymentMethod:
      typeof r["paymentMethod"] === "string" && r["paymentMethod"]
        ? r["paymentMethod"]
        : "UPI",
    amount,
    from: typeof r["from"] === "string" ? r["from"] : "",
    to: typeof r["to"] === "string" ? r["to"] : "",
    claim,
    claimStatus,
    ...(typeof r["receiptFileName"] === "string" && r["receiptFileName"]
      ? { receiptFileName: r["receiptFileName"] }
      : {}),
    ...(typeof r["driveFileId"] === "string" && r["driveFileId"]
      ? { driveFileId: r["driveFileId"] }
      : {}),
    ...(typeof r["driveWebViewLink"] === "string" && r["driveWebViewLink"]
      ? { driveWebViewLink: r["driveWebViewLink"] }
      : {}),
    createdAt:
      typeof r["createdAt"] === "number" && Number.isFinite(r["createdAt"])
        ? r["createdAt"]
        : Date.now() - idx * 1000,
  };
}

function sanitizeInvestment(raw: unknown, idx: number): TrackInvestment | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const name = typeof r["name"] === "string" ? r["name"].trim() : "";
  const startDate =
    typeof r["startDate"] === "string" && parseIsoDate(r["startDate"])
      ? r["startDate"]
      : null;
  const amountPerPayment =
    typeof r["amountPerPayment"] === "number" && Number.isFinite(r["amountPerPayment"])
      ? roundCurrency(Math.max(0, r["amountPerPayment"]))
      : null;
  if (!name || !startDate || amountPerPayment === null) return null;

  const validPlans: InvestmentPlan[] = ["Monthly", "One time", "Weekly", "Quarterly", "Yearly"];
  const plan = validPlans.includes(r["plan"] as InvestmentPlan)
    ? (r["plan"] as InvestmentPlan)
    : "Monthly";

  return {
    id: typeof r["id"] === "string" && r["id"] ? r["id"] : `inv-restored-${idx}`,
    name,
    category:
      typeof r["category"] === "string" && r["category"] ? r["category"] : "Mutual Fund",
    amountPerPayment,
    plan,
    startDate,
    autoPay: Boolean(r["autoPay"]),
    createdAt:
      typeof r["createdAt"] === "number" && Number.isFinite(r["createdAt"])
        ? r["createdAt"]
        : Date.now() - idx * 1000,
  };
}

export function loadTrackState(uid?: string | null): TrackStoreState {
  const fallback = createDefaultTrackState();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(getTrackStorageKey(uid));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<TrackStoreState>;
    if (!parsed || typeof parsed !== "object") return fallback;

    const expenses = Array.isArray(parsed.expenses)
      ? parsed.expenses
          .map((e, idx) => sanitizeExpense(e, idx))
          .filter((e): e is TrackExpense => e !== null)
      : fallback.expenses;

    const investments = Array.isArray(parsed.investments)
      ? parsed.investments
          .map((i, idx) => sanitizeInvestment(i, idx))
          .filter((i): i is TrackInvestment => i !== null)
      : fallback.investments;

    const profile: TrackProfile = {
      ...DEFAULT_PROFILE,
      ...(parsed.profile && typeof parsed.profile === "object" ? parsed.profile : {}),
      dependents:
        parsed.profile && typeof parsed.profile.dependents === "number" && Number.isFinite(parsed.profile.dependents)
          ? Math.max(0, Math.round(parsed.profile.dependents))
          : DEFAULT_PROFILE.dependents,
      monthlySalary:
        parsed.profile &&
        typeof parsed.profile.monthlySalary === "number" &&
        Number.isFinite(parsed.profile.monthlySalary)
          ? roundCurrency(Math.max(0, parsed.profile.monthlySalary))
          : DEFAULT_PROFILE.monthlySalary,
    };

    const rawCategories = parsed.settings?.categories;
    const categories =
      Array.isArray(rawCategories) && rawCategories.length > 0
        ? rawCategories
            .filter((c): c is TrackCategoryConfig => Boolean(c && typeof c.name === "string"))
            .map((c, idx) => ({
              id: typeof c.id === "string" && c.id ? c.id : `cat-${idx}`,
              name: c.name,
              monthlyBudget:
                typeof c.monthlyBudget === "number" && Number.isFinite(c.monthlyBudget)
                  ? roundCurrency(Math.max(0, c.monthlyBudget))
                  : 0,
              salaryPercent:
                typeof c.salaryPercent === "number" && Number.isFinite(c.salaryPercent)
                  ? Math.max(0, Math.min(1, c.salaryPercent))
                  : 0,
            }))
        : DEFAULT_CATEGORY_CONFIGS.map((c) => ({ ...c }));

    const settings: TrackSettings = {
      currencySymbol:
        typeof parsed.settings?.currencySymbol === "string" && parsed.settings.currencySymbol.trim()
          ? parsed.settings.currencySymbol.trim().slice(0, 4)
          : DEFAULT_SETTINGS.currencySymbol,
      warningThreshold:
        typeof parsed.settings?.warningThreshold === "number" &&
        Number.isFinite(parsed.settings.warningThreshold)
          ? Math.min(1, Math.max(0.1, parsed.settings.warningThreshold))
          : DEFAULT_SETTINGS.warningThreshold,
      categoryBudgetsEnabled: Boolean(parsed.settings?.categoryBudgetsEnabled),
      categories,
      paymentMethods:
        Array.isArray(parsed.settings?.paymentMethods) && parsed.settings.paymentMethods.length > 0
          ? (parsed.settings.paymentMethods.filter((m) => typeof m === "string") as TrackPaymentMethod[])
          : [...DEFAULT_PAYMENT_METHODS],
      savedPlaces: Array.isArray(parsed.settings?.savedPlaces)
        ? parsed.settings.savedPlaces.filter((p) => typeof p === "string" && p.trim().length > 0)
        : [...DEFAULT_SAVED_PLACES],
    };

    const viewAnchorDate =
      typeof parsed.viewAnchorDate === "string" && parseIsoDate(parsed.viewAnchorDate)
        ? parsed.viewAnchorDate
        : fallback.viewAnchorDate;

    return {
      version: 1,
      viewAnchorDate,
      expenses,
      investments,
      profile,
      settings,
    };
  } catch {
    return fallback;
  }
}

export function saveTrackState(state: TrackStoreState, uid?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getTrackStorageKey(uid), JSON.stringify(state));
    if (typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent("xperter-track-updated"));
    }
  } catch {
    // Ignore storage quota errors
  }
}

// RFC 4180 CSV helpers
function escapeCsvCell(val: string | number): string {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportExpensesToCsv(expenses: TrackExpense[]): string {
  const header = [
    "Date",
    "Category",
    "Description",
    "Payment Method",
    "Amount",
    "From",
    "To",
    "Claim",
    "Claim Status",
  ].join(",");

  const sorted = [...expenses].sort((a, b) => a.date.localeCompare(b.date));
  const lines = sorted.map((e) =>
    [
      escapeCsvCell(e.date),
      escapeCsvCell(e.category),
      escapeCsvCell(e.description),
      escapeCsvCell(e.paymentMethod),
      escapeCsvCell(e.amount),
      escapeCsvCell(e.from),
      escapeCsvCell(e.to),
      escapeCsvCell(e.claim),
      escapeCsvCell(e.claim === "Yes" ? e.claimStatus : ""),
    ].join(","),
  );

  return [header, ...lines].join("\n");
}

function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cells.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells;
}

export function importExpensesFromCsv(
  csvText: string,
  knownCategories: string[] = DEFAULT_CATEGORY_CONFIGS.map((c) => c.name),
  existingExpenses: TrackExpense[] = [],
): { imported: TrackExpense[]; skipped: number; duplicates: number } {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd())
    .filter((l) => l.length > 0);

  const imported: TrackExpense[] = [];
  let skipped = 0;
  let duplicates = 0;

  const isHeaderRow = (cells: string[]): boolean => {
    const normalized = cells.map((c) => c.trim().toLowerCase());
    return normalized.includes("date") && normalized.includes("amount");
  };

  const buildHeaderColMap = (cells: string[]): Record<string, number> => {
    const map: Record<string, number> = {};
    cells.forEach((rawCell, idx) => {
      const k = rawCell.trim().toLowerCase();
      if (k === "date") map["date"] = idx;
      else if (k === "category") map["category"] = idx;
      else if (k === "description" || k === "merchant" || k === "item") map["description"] = idx;
      else if (k === "payment method" || k === "method" || k === "payment")
        map["paymentMethod"] = idx;
      else if (k === "amount" || k === "total") map["amount"] = idx;
      else if (k === "from") map["from"] = idx;
      else if (k === "to") map["to"] = idx;
      else if (k === "claim" || k === "company claim") map["claim"] = idx;
      else if (k === "claim status") map["claimStatus"] = idx;
    });
    return map;
  };

  let colMap: Record<string, number> = {
    date: 0,
    category: 1,
    description: 2,
    paymentMethod: 3,
    amount: 4,
    from: 5,
    to: 6,
    claim: 7,
    claimStatus: 8,
  };

  const fileHasExpenseHeader = lines.some((l) => isHeaderRow(parseCsvRow(l)));
  let inExpenseSection = !fileHasExpenseHeader;
  const categoryMap = new Map(knownCategories.map((c) => [c.toLowerCase(), c]));
  const seenKeys = new Set(
    existingExpenses.map(
      (e) =>
        `${e.date}|${e.description.trim().toLowerCase()}|${roundCurrency(e.amount)}|${e.paymentMethod.trim().toLowerCase()}`,
    ),
  );

  for (let i = 0; i < lines.length; i++) {
    const row = parseCsvRow(lines[i]!);
    const col0 = (row[0] ?? "").trim();

    if (isHeaderRow(row)) {
      colMap = buildHeaderColMap(row);
      inExpenseSection = true;
      continue;
    }

    // Stop if another workbook section begins after the Expense Log header
    if (
      fileHasExpenseHeader &&
      inExpenseSection &&
      ["Investments", "Daily Spending", "Profile & Income", "Settings"].some((sec) =>
        col0.startsWith(sec),
      )
    ) {
      break;
    }

    if (!inExpenseSection) continue;

    const getCol = (key: string) => {
      const idx = colMap[key];
      return idx !== undefined ? (row[idx] ?? "").trim() : "";
    };

    const normalizedDate = parseFlexibleDateToIso(getCol("date"));
    const cleanedAmountStr = getCol("amount").replace(/[₹$€£,\s]/g, "");
    const rawAmount = cleanedAmountStr ? Number(cleanedAmountStr) : NaN;
    if (!normalizedDate || !Number.isFinite(rawAmount) || rawAmount === 0) {
      if (normalizedDate || getCol("description")) {
        skipped++;
      }
      continue;
    }

    const rawCat = getCol("category");
    const matchedCat = categoryMap.get(rawCat.toLowerCase()) ?? (rawCat || "Other");
    const description = getCol("description") || matchedCat;
    const paymentMethod = getCol("paymentMethod") || "UPI";
    const roundedAmount = roundCurrency(rawAmount);

    const dedupeKey = `${normalizedDate}|${description.toLowerCase()}|${roundedAmount}|${paymentMethod.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) {
      duplicates++;
      continue;
    }
    seenKeys.add(dedupeKey);

    const rawClaim = getCol("claim").toLowerCase() === "yes" ? "Yes" : "No";
    const rawStatus = getCol("claimStatus");
    const claimStatus: ClaimStatus =
      rawClaim === "Yes" &&
      (rawStatus === "Applied" || rawStatus === "Approved" || rawStatus === "Rejected")
        ? rawStatus
        : "";

    imported.push({
      id: `exp-csv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      date: normalizedDate,
      category: matchedCat,
      description,
      paymentMethod,
      amount: roundedAmount,
      from: getCol("from"),
      to: getCol("to"),
      claim: rawClaim,
      claimStatus,
      createdAt: Date.now() + i,
    });
  }

  return { imported, skipped, duplicates };
}
