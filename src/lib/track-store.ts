export type BudgetMode = "none" | "fixed" | "percentSalary";

export interface TrackCategory {
  id: string;
  name: string;
  budgetMode: BudgetMode;
  fixedBudget: number;
  salaryPercent: number; // stored as fraction 0..1 (e.g. 0.08 = 8%)
}

export type ClaimStatus = "" | "Applied" | "Approved" | "Rejected";

export interface TrackExpense {
  id: string;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
  paymentMethod: string;
  amount: number; // positive = expense, negative = refund
  from?: string;
  to?: string;
  claim: boolean;
  claimStatus: ClaimStatus;
}

export type InvestmentPlan = "One time" | "Daily" | "Weekly" | "Monthly" | "Yearly";

export interface TrackInvestment {
  id: string;
  name: string;
  category: string;
  amountPerPayment: number;
  plan: InvestmentPlan;
  startDate: string; // YYYY-MM-DD
  autoPay: boolean;
}

export interface TrackConfig {
  currencySymbol: string;
  monthlySalary: number;
  warningThreshold: number; // fraction 0..1 (e.g. 0.8 = 80%)
  categories: TrackCategory[];
  paymentMethods: string[];
  places: string[];
}

export interface TrackState {
  version: 1;
  config: TrackConfig;
  expenses: TrackExpense[];
  investments: TrackInvestment[];
}

export const TRACK_STORAGE_KEY = "xperter.track.v1";

export const INVESTMENT_CATEGORIES = [
  "Mutual Fund",
  "Stocks",
  "Gold",
  "ETF",
  "FD / RD",
  "Crypto",
  "Other",
] as const;

export const INVESTMENT_PLANS: InvestmentPlan[] = [
  "One time",
  "Daily",
  "Weekly",
  "Monthly",
  "Yearly",
];

const DEFAULT_CATEGORIES: Array<{ name: string; salaryPercent: number }> = [
  { name: "Food & Dining", salaryPercent: 0.08 },
  { name: "Groceries", salaryPercent: 0.1 },
  { name: "Transport", salaryPercent: 0.04 },
  { name: "Rent / Housing", salaryPercent: 0.16 },
  { name: "Utilities & Bills", salaryPercent: 0.04 },
  { name: "Shopping", salaryPercent: 0.06 },
  { name: "Health", salaryPercent: 0.03 },
  { name: "Education", salaryPercent: 0.04 },
  { name: "Entertainment", salaryPercent: 0.03 },
  { name: "Travel", salaryPercent: 0.04 },
  { name: "Subscriptions", salaryPercent: 0.016 },
  { name: "Other", salaryPercent: 0.03 },
];

const DEFAULT_PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Debit Card",
  "Credit Card",
  "Net Banking",
  "Other",
];

const DEFAULT_PLACES = [
  "Erode Lakshmi Nagar Bye Pass 1",
  "KR Puram Railway Station",
  "Triaxis Splendour",
  "PES University",
  "Home",
  "Office",
];

const DEFAULT_EXPENSES: TrackExpense[] = [
  {
    id: "exp_1",
    date: "2026-12-01",
    category: "Food & Dining",
    description: "Buy lunch from WOW! China for Dinner",
    paymentMethod: "UPI",
    amount: 191.02,
    claim: true,
    claimStatus: "Applied",
  },
  {
    id: "exp_2",
    date: "2026-12-01",
    category: "Food & Dining",
    description: "Buy Lal Andhra Murukku and A2B ButterMurukku Namkeen for Lokesh Anna",
    paymentMethod: "UPI",
    amount: 139,
    claim: false,
    claimStatus: "",
  },
  {
    id: "exp_3",
    date: "2026-12-01",
    category: "Food & Dining",
    description: "Buy Coconut Oil, Lays, Frozen Dessert Cone Icecream",
    paymentMethod: "UPI",
    amount: 230,
    claim: false,
    claimStatus: "",
  },
  {
    id: "exp_4",
    date: "2026-12-01",
    category: "Other",
    description: "Send 5K to Family",
    paymentMethod: "UPI",
    amount: 5000,
    claim: false,
    claimStatus: "",
  },
  {
    id: "exp_5",
    date: "2026-11-28",
    category: "Food & Dining",
    description: "Buy Breakfast from toing Plain Dosa, Set Dosa, Order Packing Charges",
    paymentMethod: "UPI",
    amount: 171,
    claim: true,
    claimStatus: "Applied",
  },
  {
    id: "exp_6",
    date: "2026-11-28",
    category: "Other",
    description: "Bought Decorative Small Box for my Amma and Appa at Dmart",
    paymentMethod: "UPI",
    amount: 70,
    claim: false,
    claimStatus: "",
  },
  {
    id: "exp_7",
    date: "2026-11-24",
    category: "Food & Dining",
    description: "Me and Jagan anna went for night dinner",
    paymentMethod: "UPI",
    amount: 200,
    claim: false,
    claimStatus: "",
  },
  {
    id: "exp_8",
    date: "2026-11-24",
    category: "Other",
    description: "Jagadeep sir marriage Contribution",
    paymentMethod: "UPI",
    amount: 300,
    claim: false,
    claimStatus: "",
  },
  {
    id: "exp_9",
    date: "2026-11-20",
    category: "Utilities & Bills",
    description: "Fab Liquid for washing cloths",
    paymentMethod: "UPI",
    amount: 78,
    claim: false,
    claimStatus: "",
  },
  {
    id: "exp_10",
    date: "2026-11-19",
    category: "Travel",
    description: "PES University",
    paymentMethod: "UPI",
    amount: 353,
    from: "Triaxis Splendour",
    to: "PES University",
    claim: false,
    claimStatus: "",
  },
  {
    id: "exp_11",
    date: "2026-11-17",
    category: "Travel",
    description: "KR Puram Railway Station to Triaxis Splendour",
    paymentMethod: "UPI",
    amount: 175,
    from: "KR Puram Railway Station",
    to: "Triaxis Splendour",
    claim: false,
    claimStatus: "",
  },
  {
    id: "exp_12",
    date: "2026-11-17",
    category: "Food & Dining",
    description: "Food Expense at Triaxis",
    paymentMethod: "UPI",
    amount: 274.05,
    claim: true,
    claimStatus: "Applied",
  },
  {
    id: "exp_13",
    date: "2026-11-17",
    category: "Travel",
    description: "Erode Lakshmi Nagar Bye Pass 1 to KR Puram Railway Station",
    paymentMethod: "UPI",
    amount: 839,
    from: "Erode Lakshmi Nagar Bye Pass 1",
    to: "KR Puram Railway Station",
    claim: true,
    claimStatus: "Applied",
  },
];

const DEFAULT_INVESTMENTS: TrackInvestment[] = [
  {
    id: "inv_1",
    name: "HDFC Nifty 50 Index Fund",
    category: "Mutual Fund",
    amountPerPayment: 1000,
    plan: "Monthly",
    startDate: "2026-11-11",
    autoPay: true,
  },
  {
    id: "inv_2",
    name: "HDFC Nifty Smallcap 250",
    category: "Stocks",
    amountPerPayment: 200,
    plan: "One time",
    startDate: "2026-11-03",
    autoPay: false,
  },
  {
    id: "inv_3",
    name: "Aura Gold",
    category: "Gold",
    amountPerPayment: 501,
    plan: "One time",
    startDate: "2026-11-03",
    autoPay: false,
  },
];

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function createDefaultTrackState(): TrackState {
  return {
    version: 1,
    config: {
      currencySymbol: "₹",
      monthlySalary: 10000,
      warningThreshold: 0.8,
      categories: DEFAULT_CATEGORIES.map((c, idx) => ({
        id: `cat_${idx + 1}`,
        name: c.name,
        budgetMode: "none",
        fixedBudget: 0,
        salaryPercent: c.salaryPercent,
      })),
      paymentMethods: [...DEFAULT_PAYMENT_METHODS],
      places: [...DEFAULT_PLACES],
    },
    expenses: DEFAULT_EXPENSES.map((e) => ({ ...e })),
    investments: DEFAULT_INVESTMENTS.map((i) => ({ ...i })),
  };
}

export function createEmptyTrackState(): TrackState {
  const base = createDefaultTrackState();
  return {
    ...base,
    expenses: [],
    investments: [],
  };
}

export function loadTrackState(): TrackState {
  if (typeof window === "undefined") return createDefaultTrackState();
  try {
    const raw = window.localStorage?.getItem(TRACK_STORAGE_KEY);
    if (!raw) return createDefaultTrackState();
    const parsed = JSON.parse(raw) as Partial<TrackState>;
    if (!parsed || typeof parsed !== "object" || !parsed.config) {
      return createDefaultTrackState();
    }
    const defaults = createDefaultTrackState();
    return {
      version: 1,
      config: {
        currencySymbol: parsed.config.currencySymbol || defaults.config.currencySymbol,
        monthlySalary:
          typeof parsed.config.monthlySalary === "number" &&
          Number.isFinite(parsed.config.monthlySalary)
            ? Math.max(0, parsed.config.monthlySalary)
            : defaults.config.monthlySalary,
        warningThreshold:
          typeof parsed.config.warningThreshold === "number" &&
          parsed.config.warningThreshold > 0 &&
          parsed.config.warningThreshold <= 1
            ? parsed.config.warningThreshold
            : defaults.config.warningThreshold,
        categories: Array.isArray(parsed.config.categories)
          ? parsed.config.categories
          : defaults.config.categories,
        paymentMethods: Array.isArray(parsed.config.paymentMethods)
          ? parsed.config.paymentMethods
          : defaults.config.paymentMethods,
        places: Array.isArray(parsed.config.places)
          ? parsed.config.places
          : defaults.config.places,
      },
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      investments: Array.isArray(parsed.investments) ? parsed.investments : [],
    };
  } catch {
    return createDefaultTrackState();
  }
}

export function saveTrackState(state: TrackState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage?.setItem(TRACK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function formatLocalDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIsoDateParts(dateIso: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function getDaysInMonth(yearMonth: string): number {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return 30;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return new Date(year, month, 0).getDate();
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return formatLocalDateIso(new Date()).slice(0, 7);
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1 + deltaMonths;
  const target = new Date(year, monthIdx, 1);
  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
}

export function formatMonthHeading(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return yearMonth;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return dt.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function getWeekBoundsMonSun(refDateIso: string): { start: string; end: string } {
  const parts = parseIsoDateParts(refDateIso);
  const ref = parts ? new Date(parts.year, parts.month - 1, parts.day) : new Date();
  const dayOfWeek = ref.getDay(); // 0=Sun..6=Sat
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + diffToMon);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return {
    start: formatLocalDateIso(monday),
    end: formatLocalDateIso(sunday),
  };
}

export function resolveCategoryBudget(cat: TrackCategory, monthlySalary: number): number {
  if (cat.budgetMode === "fixed") {
    return roundMoney(Math.max(0, cat.fixedBudget));
  }
  if (cat.budgetMode === "percentSalary") {
    return roundMoney(Math.max(0, monthlySalary * Math.max(0, cat.salaryPercent)));
  }
  return 0;
}

export function getInvestmentOccurrencesInMonth(
  inv: TrackInvestment,
  yearMonth: string,
): Array<{ date: string; amount: number }> {
  if (!inv.autoPay || inv.amountPerPayment <= 0) return [];
  const startParts = parseIsoDateParts(inv.startDate);
  if (!startParts) return [];
  const monthMatch = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!monthMatch) return [];

  const targetYear = Number(monthMatch[1]);
  const targetMonth = Number(monthMatch[2]);
  const daysInMonth = new Date(targetYear, targetMonth, 0).getDate();
  const monthStartIso = `${yearMonth}-01`;
  const monthEndIso = `${yearMonth}-${String(daysInMonth).padStart(2, "0")}`;

  if (inv.startDate > monthEndIso) return [];

  const results: Array<{ date: string; amount: number }> = [];
  const amt = roundMoney(inv.amountPerPayment);

  if (inv.plan === "One time") {
    if (inv.startDate >= monthStartIso && inv.startDate <= monthEndIso) {
      results.push({ date: inv.startDate, amount: amt });
    }
    return results;
  }

  if (inv.plan === "Daily") {
    const startDay = inv.startDate > monthStartIso ? startParts.day : 1;
    for (let d = startDay; d <= daysInMonth; d++) {
      results.push({
        date: `${yearMonth}-${String(d).padStart(2, "0")}`,
        amount: amt,
      });
    }
    return results;
  }

  if (inv.plan === "Weekly") {
    const startDow = new Date(startParts.year, startParts.month - 1, startParts.day).getDay();
    for (let d = 1; d <= daysInMonth; d++) {
      const candidate = new Date(targetYear, targetMonth - 1, d);
      const iso = `${yearMonth}-${String(d).padStart(2, "0")}`;
      if (iso >= inv.startDate && candidate.getDay() === startDow) {
        results.push({ date: iso, amount: amt });
      }
    }
    return results;
  }

  if (inv.plan === "Monthly") {
    const day = Math.min(startParts.day, daysInMonth);
    const iso = `${yearMonth}-${String(day).padStart(2, "0")}`;
    if (iso >= inv.startDate) {
      results.push({ date: iso, amount: amt });
    }
    return results;
  }

  if (inv.plan === "Yearly") {
    if (targetMonth === startParts.month && targetYear >= startParts.year) {
      const day = Math.min(startParts.day, daysInMonth);
      const iso = `${yearMonth}-${String(day).padStart(2, "0")}`;
      if (iso >= inv.startDate) {
        results.push({ date: iso, amount: amt });
      }
    }
  }

  return results;
}

export type CategoryHealthStatus = "no_budget" | "ok" | "warning" | "over";

export interface CategorySummaryRow {
  id: string;
  name: string;
  budget: number;
  spent: number;
  remaining: number;
  pctUsed: number | null;
  status: CategoryHealthStatus;
  txCount: number;
}

export interface DailyLedgerRow {
  date: string;
  dayNum: number;
  weekday: string;
  spent: number;
  cumulativeSpent: number;
  budgetPace: number;
  invested: number;
  cumulativeInvested: number;
  balanceLeft: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface TrackDashboardSummary {
  yearMonth: string;
  monthLabel: string;
  monthStart: string;
  monthEnd: string;
  daysInMonth: number;
  daysElapsed: number;
  todayIso: string;
  todaySpent: number;
  weekSpent: number;
  monthSpent: number;
  totalBudget: number;
  remainingBudget: number;
  budgetUsedPct: number | null;
  avgPerDay: number;
  dailyBudgetAllowance: number;
  projectedMonthEnd: number;
  topCategory: string;
  transactionCount: number;
  uncategorizedSpent: number;
  categoryBreakdown: CategorySummaryRow[];
  paymentBreakdown: Array<{ method: string; spent: number; sharePct: number }>;
  cashFlow: {
    salary: number;
    invested: number;
    availableAfterInvestments: number;
    expenses: number;
    savingsLeft: number;
    savingsRatePct: number;
    plannedBudget: number;
    plannedSavings: number;
  };
  claims: {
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
    netAfterApproved: number;
  };
  investmentsSummary: {
    activeCount: number;
    totalDeducted: number;
    salaryAfterInvestments: number;
    rows: Array<
      TrackInvestment & {
        paymentsThisMonth: number;
        deductedThisMonth: number;
        hasMissingStartDate: boolean;
      }
    >;
  };
  dailyLedger: DailyLedgerRow[];
}

export function computeTrackDashboard(
  state: TrackState,
  yearMonth: string,
  todayIso: string = formatLocalDateIso(new Date()),
): TrackDashboardSummary {
  const daysInMonth = getDaysInMonth(yearMonth);
  const monthStart = `${yearMonth}-01`;
  const monthEnd = `${yearMonth}-${String(daysInMonth).padStart(2, "0")}`;
  const todayMonth = todayIso.slice(0, 7);

  let daysElapsed = daysInMonth;
  if (yearMonth === todayMonth) {
    daysElapsed = Math.min(daysInMonth, Math.max(1, Number(todayIso.slice(8, 10)) || 1));
  } else if (yearMonth > todayMonth) {
    daysElapsed = 0;
  }

  const weekBounds = getWeekBoundsMonSun(todayIso);
  const monthExpenses = state.expenses.filter(
    (e) => e.date >= monthStart && e.date <= monthEnd,
  );

  const monthSpent = roundMoney(monthExpenses.reduce((acc, e) => acc + e.amount, 0));
  const todaySpent = roundMoney(
    state.expenses
      .filter((e) => e.date === todayIso)
      .reduce((acc, e) => acc + e.amount, 0),
  );
  const weekSpent = roundMoney(
    state.expenses
      .filter((e) => e.date >= weekBounds.start && e.date <= weekBounds.end)
      .reduce((acc, e) => acc + e.amount, 0),
  );

  // Category breakdown
  const spentByCategory = new Map<string, { spent: number; count: number }>();
  for (const exp of monthExpenses) {
    const prev = spentByCategory.get(exp.category) || { spent: 0, count: 0 };
    spentByCategory.set(exp.category, {
      spent: roundMoney(prev.spent + exp.amount),
      count: prev.count + 1,
    });
  }

  const salary = Math.max(0, state.config.monthlySalary);
  const threshold = state.config.warningThreshold;
  const knownCategoryNames = new Set(state.config.categories.map((c) => c.name));

  const categoryBreakdown: CategorySummaryRow[] = state.config.categories.map((cat) => {
    const budget = resolveCategoryBudget(cat, salary);
    const stat = spentByCategory.get(cat.name) || { spent: 0, count: 0 };
    const remaining = roundMoney(budget - stat.spent);
    const pctUsed = budget > 0 ? roundMoney((stat.spent / budget) * 100) : null;
    let status: CategoryHealthStatus = "no_budget";
    if (budget > 0) {
      if (stat.spent > budget) status = "over";
      else if (stat.spent >= budget * threshold) status = "warning";
      else status = "ok";
    }
    return {
      id: cat.id,
      name: cat.name,
      budget,
      spent: stat.spent,
      remaining,
      pctUsed,
      status,
      txCount: stat.count,
    };
  });

  // Track expenses whose category name is not currently in config.categories
  let uncategorizedSpent = 0;
  for (const [catName, stat] of spentByCategory.entries()) {
    if (!knownCategoryNames.has(catName)) {
      uncategorizedSpent = roundMoney(uncategorizedSpent + stat.spent);
    }
  }

  const totalBudget = roundMoney(
    categoryBreakdown.reduce((acc, row) => acc + row.budget, 0),
  );
  const remainingBudget = roundMoney(totalBudget - monthSpent);
  const budgetUsedPct =
    totalBudget > 0 ? roundMoney((monthSpent / totalBudget) * 100) : null;

  const avgPerDay =
    daysElapsed > 0 ? roundMoney(monthSpent / daysElapsed) : 0;
  const remainingDays = Math.max(0, daysInMonth - daysElapsed);
  const dailyBudgetAllowance =
    totalBudget > 0
      ? remainingDays > 0
        ? roundMoney(Math.max(0, remainingBudget) / remainingDays)
        : roundMoney(Math.max(0, remainingBudget))
      : 0;
  const projectedMonthEnd =
    daysElapsed > 0 ? roundMoney(avgPerDay * daysInMonth) : monthSpent;

  let topCategory = "None";
  let topSpend = 0;
  for (const [name, stat] of spentByCategory.entries()) {
    if (stat.spent > topSpend) {
      topSpend = stat.spent;
      topCategory = name;
    }
  }

  // Payment method breakdown
  const spentByMethod = new Map<string, number>();
  for (const method of state.config.paymentMethods) {
    spentByMethod.set(method, 0);
  }
  for (const exp of monthExpenses) {
    spentByMethod.set(
      exp.paymentMethod,
      roundMoney((spentByMethod.get(exp.paymentMethod) || 0) + exp.amount),
    );
  }
  const paymentBreakdown = Array.from(spentByMethod.entries()).map(([method, spent]) => ({
    method,
    spent,
    sharePct: monthSpent > 0 ? roundMoney((spent / monthSpent) * 100) : 0,
  }));

  // Investments & Daily auto-pay map
  const investedByDate = new Map<string, number>();
  const investmentRows = state.investments.map((inv) => {
    const hasMissingStartDate = inv.autoPay && !parseIsoDateParts(inv.startDate);
    const occs = getInvestmentOccurrencesInMonth(inv, yearMonth);
    let deducted = 0;
    for (const occ of occs) {
      deducted = roundMoney(deducted + occ.amount);
      investedByDate.set(
        occ.date,
        roundMoney((investedByDate.get(occ.date) || 0) + occ.amount),
      );
    }
    return {
      ...inv,
      paymentsThisMonth: occs.length,
      deductedThisMonth: deducted,
      hasMissingStartDate,
    };
  });

  const activeCount = investmentRows.filter((r) => r.autoPay && !r.hasMissingStartDate).length;
  const totalDeducted = roundMoney(
    investmentRows.reduce((acc, r) => acc + r.deductedThisMonth, 0),
  );
  const salaryAfterInvestments = roundMoney(salary - totalDeducted);
  const savingsLeft = roundMoney(salary - totalDeducted - monthSpent);
  const savingsRatePct =
    salary > 0 ? roundMoney((savingsLeft / salary) * 100) : 0;

  // Company Claims breakdown (for viewed month)
  const claimExpenses = monthExpenses.filter((e) => e.claim);
  const applied = claimExpenses.filter((e) => e.claimStatus === "Applied");
  const approved = claimExpenses.filter((e) => e.claimStatus === "Approved");
  const rejected = claimExpenses.filter((e) => e.claimStatus === "Rejected");
  const unset = claimExpenses.filter((e) => !e.claimStatus);

  const sumAmounts = (items: TrackExpense[]) =>
    roundMoney(items.reduce((acc, item) => acc + item.amount, 0));

  const approvedAmount = sumAmounts(approved);

  // Daily Ledger (day 1..daysInMonth)
  const spentByDate = new Map<string, number>();
  for (const exp of monthExpenses) {
    spentByDate.set(exp.date, roundMoney((spentByDate.get(exp.date) || 0) + exp.amount));
  }

  const [yStr, mStr] = yearMonth.split("-");
  const yNum = Number(yStr);
  const mNum = Number(mStr);
  const dailyLedger: DailyLedgerRow[] = [];
  let runningSpent = 0;
  let runningInvested = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateIso = `${yearMonth}-${String(d).padStart(2, "0")}`;
    const dt = new Date(yNum, mNum - 1, d);
    const weekday = dt.toLocaleDateString("en-US", { weekday: "short" });
    const daySpent = spentByDate.get(dateIso) || 0;
    const dayInvested = investedByDate.get(dateIso) || 0;

    runningSpent = roundMoney(runningSpent + daySpent);
    runningInvested = roundMoney(runningInvested + dayInvested);

    dailyLedger.push({
      date: dateIso,
      dayNum: d,
      weekday,
      spent: daySpent,
      cumulativeSpent: runningSpent,
      budgetPace: totalBudget > 0 ? roundMoney((totalBudget / daysInMonth) * d) : 0,
      invested: dayInvested,
      cumulativeInvested: runningInvested,
      balanceLeft: roundMoney(salary - runningSpent - runningInvested),
      isToday: dateIso === todayIso,
      isFuture: dateIso > todayIso,
    });
  }

  return {
    yearMonth,
    monthLabel: formatMonthHeading(yearMonth),
    monthStart,
    monthEnd,
    daysInMonth,
    daysElapsed,
    todayIso,
    todaySpent,
    weekSpent,
    monthSpent,
    totalBudget,
    remainingBudget,
    budgetUsedPct,
    avgPerDay,
    dailyBudgetAllowance,
    projectedMonthEnd,
    topCategory,
    transactionCount: monthExpenses.length,
    uncategorizedSpent,
    categoryBreakdown,
    paymentBreakdown,
    cashFlow: {
      salary,
      invested: totalDeducted,
      availableAfterInvestments: salaryAfterInvestments,
      expenses: monthSpent,
      savingsLeft,
      savingsRatePct,
      plannedBudget: totalBudget,
      plannedSavings: roundMoney(salary - totalDeducted - totalBudget),
    },
    claims: {
      markedAmount: sumAmounts(claimExpenses),
      markedCount: claimExpenses.length,
      appliedAmount: sumAmounts(applied),
      appliedCount: applied.length,
      approvedAmount,
      approvedCount: approved.length,
      rejectedAmount: sumAmounts(rejected),
      rejectedCount: rejected.length,
      unsetAmount: sumAmounts(unset),
      unsetCount: unset.length,
      netAfterApproved: roundMoney(monthSpent - approvedAmount),
    },
    investmentsSummary: {
      activeCount,
      totalDeducted,
      salaryAfterInvestments,
      rows: investmentRows,
    },
    dailyLedger,
  };
}

export function formatTrackMoney(
  amount: number,
  currencySymbol = "₹",
  options?: { showSign?: boolean },
): string {
  const rounded = roundMoney(amount);
  const abs = Math.abs(rounded);
  const locale = currencySymbol === "₹" ? "en-IN" : "en-US";
  const hasDecimals = Math.abs(abs - Math.round(abs)) > 0.001;
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(abs);
  const sign =
    rounded < 0 ? "-" : options?.showSign && rounded > 0 ? "+" : "";
  return `${sign}${currencySymbol}${formatted}`;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

function csvEscape(val: string | number | boolean | undefined): string {
  const s = String(val ?? "");
  if (/[,"\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportTrackExpensesCsv(expenses: TrackExpense[]): string {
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

  const rows = expenses.map((e) =>
    [
      csvEscape(e.date),
      csvEscape(e.category),
      csvEscape(e.description),
      csvEscape(e.paymentMethod),
      csvEscape(e.amount),
      csvEscape(e.from || ""),
      csvEscape(e.to || ""),
      csvEscape(e.claim ? "Yes" : "No"),
      csvEscape(e.claimStatus || ""),
    ].join(","),
  );

  return [header, ...rows].join("\n");
}

/**
 * Imports either a standalone Expense CSV or a multi-sheet Daily Expense Tracker CSV export.
 * Deduplicates matching (date + description + amount) rows cleanly.
 */
export function parseTrackCsvImport(
  csvText: string,
  currentState: TrackState,
): { expensesAdded: number; investmentsAdded: number; nextState: TrackState } {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const existingExpKeys = new Set(
    currentState.expenses.map((e) => `${e.date}|${e.description.trim()}|${e.amount}`),
  );
  const existingInvKeys = new Set(
    currentState.investments.map((i) => `${i.name.trim().toLowerCase()}|${i.startDate}`),
  );

  const importedExpenses: TrackExpense[] = [];
  const importedInvestments: TrackInvestment[] = [];
  let salaryOverride: number | null = null;
  let mode: "unknown" | "expense" | "investment" = "unknown";

  for (const line of lines) {
    const cols = splitCsvLine(line);
    const first = cols[0] || "";

    if (first === "Date" && cols[1] === "Category" && cols[4] === "Amount") {
      mode = "expense";
      continue;
    }
    if (first === "Investment name" && cols[1] === "Category" && cols[3] === "Plan") {
      mode = "investment";
      continue;
    }
    if (first === "Monthly salary (take-home)" && cols[1]) {
      const s = Number(cols[1]);
      if (Number.isFinite(s) && s >= 0) salaryOverride = s;
      continue;
    }
    if (
      first === "Investments" ||
      first === "Total" ||
      first === "Daily Spending" ||
      first.startsWith("Daily Spending -") ||
      first === "Profile & Income" ||
      first === "Settings"
    ) {
      mode = "unknown";
      continue;
    }

    if (mode === "expense" && parseIsoDateParts(first)) {
      const amountNum = Number(cols[4]);
      if (!Number.isFinite(amountNum)) continue;
      const desc = (cols[2] || "").trim() || (cols[1] || "Expense");
      const key = `${first}|${desc}|${amountNum}`;
      if (existingExpKeys.has(key)) continue;
      existingExpKeys.add(key);

      const claimRaw = (cols[7] || "").toLowerCase();
      const statusRaw = (cols[8] || "") as ClaimStatus;
      const validStatus: ClaimStatus =
        statusRaw === "Applied" || statusRaw === "Approved" || statusRaw === "Rejected"
          ? statusRaw
          : "";

      const fromVal = cols[5] && cols[5] !== "-" ? cols[5] : undefined;
      const toVal = cols[6] && cols[6] !== "-" ? cols[6] : undefined;

      importedExpenses.push({
        id: `exp_imp_${Date.now()}_${importedExpenses.length}`,
        date: first,
        category: cols[1] || "Other",
        description: desc,
        paymentMethod: cols[3] || "UPI",
        amount: roundMoney(amountNum),
        claim: claimRaw === "yes" || claimRaw === "true",
        claimStatus: validStatus,
        ...(fromVal ? { from: fromVal } : {}),
        ...(toVal ? { to: toVal } : {}),
      });
    } else if (mode === "investment" && first && first !== "Total" && cols[2]) {
      const amt = Number(cols[2]);
      const startDate = cols[4] || "";
      if (!Number.isFinite(amt) || amt <= 0) continue;
      const key = `${first.trim().toLowerCase()}|${startDate}`;
      if (existingInvKeys.has(key)) continue;
      existingInvKeys.add(key);

      const plan = INVESTMENT_PLANS.includes(cols[3] as InvestmentPlan)
        ? (cols[3] as InvestmentPlan)
        : "Monthly";
      importedInvestments.push({
        id: `inv_imp_${Date.now()}_${importedInvestments.length}`,
        name: first,
        category: cols[1] || "Mutual Fund",
        amountPerPayment: roundMoney(amt),
        plan,
        startDate: parseIsoDateParts(startDate) ? startDate : "",
        autoPay: (cols[5] || "").toLowerCase() === "yes",
      });
    }
  }

  const nextState: TrackState = {
    ...currentState,
    config: {
      ...currentState.config,
      ...(salaryOverride !== null ? { monthlySalary: salaryOverride } : {}),
    },
    expenses: [...importedExpenses, ...currentState.expenses].sort((a, b) =>
      b.date.localeCompare(a.date),
    ),
    investments: [...currentState.investments, ...importedInvestments],
  };

  return {
    expensesAdded: importedExpenses.length,
    investmentsAdded: importedInvestments.length,
    nextState,
  };
}
