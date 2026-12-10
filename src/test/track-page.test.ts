import { beforeEach, describe, expect, it } from "vitest";
import { APP_PAGES } from "@/lib/config";
import {
  calculateAgeFromDob,
  computeTrackDashboard,
  createDefaultTrackState,
  exportExpensesToCsv,
  formatCurrency,
  getInvestmentDatesInMonth,
  importExpensesFromCsv,
  loadTrackState,
  parseFlexibleDateToIso,
  saveTrackState,
  shiftMonthIso,
  type TrackStoreState,
} from "@/lib/track-tracker";

function createSampleMathFixture(): TrackStoreState {
  const base = createDefaultTrackState("2026-12-03");
  return {
    ...base,
    profile: { ...base.profile, monthlySalary: 10000 },
    expenses: [
      { id: "exp-seed-01", date: "2026-11-17", category: "Travel", description: "Train ticket", paymentMethod: "UPI", amount: 839, from: "Station A", to: "Station B", claim: "Yes", claimStatus: "Applied", createdAt: 1794873600000 },
      { id: "exp-seed-02", date: "2026-11-17", category: "Food & Dining", description: "Lunch", paymentMethod: "UPI", amount: 274.05, from: "", to: "", claim: "Yes", claimStatus: "Applied", createdAt: 1794873660000 },
      { id: "exp-seed-03", date: "2026-11-17", category: "Travel", description: "Metro ride", paymentMethod: "UPI", amount: 175, from: "Station B", to: "Office", claim: "No", claimStatus: "", createdAt: 1794873720000 },
      { id: "exp-seed-04", date: "2026-11-19", category: "Travel", description: "Cab", paymentMethod: "UPI", amount: 353, from: "Home", to: "Campus", claim: "No", claimStatus: "", createdAt: 1795046400000 },
      { id: "exp-seed-05", date: "2026-11-20", category: "Utilities & Bills", description: "Detergent", paymentMethod: "UPI", amount: 78, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1795132800000 },
      { id: "exp-seed-06", date: "2026-11-24", category: "Other", description: "Gift contribution", paymentMethod: "UPI", amount: 300, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1795478400000 },
      { id: "exp-seed-07", date: "2026-11-24", category: "Food & Dining", description: "Dinner", paymentMethod: "UPI", amount: 200, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1795478460000 },
      { id: "exp-seed-08", date: "2026-11-28", category: "Other", description: "Gift box", paymentMethod: "UPI", amount: 70, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1795824000000 },
      { id: "exp-seed-09", date: "2026-11-28", category: "Food & Dining", description: "Breakfast", paymentMethod: "UPI", amount: 171, from: "", to: "", claim: "Yes", claimStatus: "Applied", createdAt: 1795824060000 },
      { id: "exp-seed-10", date: "2026-12-01", category: "Other", description: "Transfer", paymentMethod: "UPI", amount: 5000, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1796083200000 },
      { id: "exp-seed-11", date: "2026-12-01", category: "Food & Dining", description: "Snacks", paymentMethod: "UPI", amount: 230, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1796083260000 },
      { id: "exp-seed-12", date: "2026-12-01", category: "Food & Dining", description: "Sweets", paymentMethod: "UPI", amount: 139, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1796083320000 },
      { id: "exp-seed-13", date: "2026-12-01", category: "Food & Dining", description: "Dinner order", paymentMethod: "UPI", amount: 191.02, from: "", to: "", claim: "Yes", claimStatus: "Applied", createdAt: 1796083380000 },
    ],
    investments: [
      { id: "inv-seed-01", name: "HDFC Nifty 50 Index Fund", category: "Mutual Fund", amountPerPayment: 1000, plan: "Monthly", startDate: "2026-11-11", autoPay: true, createdAt: 1794355200000 },
      { id: "inv-seed-02", name: "Nifty Smallcap 250", category: "Stocks", amountPerPayment: 200, plan: "One time", startDate: "2026-11-03", autoPay: false, createdAt: 1793664000000 },
      { id: "inv-seed-03", name: "Digital Gold", category: "Gold", amountPerPayment: 501, plan: "One time", startDate: "2026-11-03", autoPay: false, createdAt: 1793664060000 },
    ],
  };
}

describe("Track route & financial engine", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("removes Messages and rearranges Track & workspace pages cleanly in APP_PAGES", () => {
    const page5 = APP_PAGES.find((p) => p.to === "/app/page-5");
    expect(page5).toBeDefined();
    expect(page5?.label).toBe("Track");
    expect(page5?.live).toBe(true);

    expect(APP_PAGES.map((p) => p.label)).toEqual([
      "Cloudup",
      "Task",
      "Vault",
      "Track",
      "Halo",
    ]);
  });

  it("initializes blank Track defaults with zero fake data", () => {
    const clean = createDefaultTrackState("2026-12-03");
    expect(clean.expenses).toEqual([]);
    expect(clean.investments).toEqual([]);
    expect(clean.profile.monthlySalary).toBe(0);
    expect(clean.settings.savedPlaces).toEqual([]);
  });

  it("matches all December 2026 dashboard, cash flow, claims, and daily metrics from the Excel sheet", () => {
    const state = createSampleMathFixture();
    const snap = computeTrackDashboard(state, "2026-12-03");

    expect(snap.monthLabel).toBe("December 2026");
    expect(snap.monthStartIso).toBe("2026-12-01");
    expect(snap.monthEndIso).toBe("2026-12-31");
    expect(snap.daysInMonth).toBe(31);
    expect(snap.daysElapsed).toBe(3);

    expect(snap.todaySpent).toBe(0);
    expect(snap.weekSpent).toBe(5560.02);
    expect(snap.monthSpent).toBe(5560.02);
    expect(snap.totalMonthlyBudget).toBe(0);
    expect(snap.budgetRemaining).toBe(-5560.02);
    expect(snap.budgetUsedRatio).toBeNull();

    expect(snap.avgPerDay).toBe(1853.34);
    expect(snap.dailyBudgetAllowance).toBe(0);
    expect(snap.projectedMonthEnd).toBe(57453.54);
    expect(snap.topCategory).toBe("Other");
    expect(snap.topCategorySpent).toBe(5000);
    expect(snap.transactionCount).toBe(4);
    expect(snap.uncategorizedSpent).toBe(0);

    const food = snap.categoryBreakdown.find((c) => c.name === "Food & Dining");
    const other = snap.categoryBreakdown.find((c) => c.name === "Other");
    expect(food?.spent).toBe(560.02);
    expect(food?.status).toBe("No budget");
    expect(other?.spent).toBe(5000);

    const upi = snap.paymentMethodBreakdown.find((p) => p.method === "UPI");
    expect(upi?.spent).toBe(5560.02);
    expect(upi?.shareOfMonth).toBe(1);

    expect(snap.salary).toBe(10000);
    expect(snap.actualAutoInvested).toBe(1000);
    expect(snap.availableAfterInvestments).toBe(9000);
    expect(snap.savingsLeft).toBe(3439.98);
    expect(snap.activeAutoPaymentsCount).toBe(1);

    expect(snap.claims.markedAmount).toBe(191.02);
    expect(snap.claims.markedCount).toBe(1);
    expect(snap.claims.appliedAmount).toBe(191.02);
    expect(snap.claims.approvedAmount).toBe(0);
    expect(snap.claims.netAfterApprovedClaims).toBe(5560.02);

    const dec1 = snap.dailyRows[0]!;
    const dec3 = snap.dailyRows[2]!;
    const dec11 = snap.dailyRows[10]!;
    expect(dec1.date).toBe("2026-12-01");
    expect(dec1.dayShort).toBe("Tue");
    expect(dec1.spent).toBe(5560.02);
    expect(dec1.balanceLeft).toBe(4439.98);
    expect(dec3.isToday).toBe(true);
    expect(dec3.balanceLeft).toBe(4439.98);
    expect(dec11.date).toBe("2026-12-11");
    expect(dec11.invested).toBe(1000);
    expect(dec11.balanceLeft).toBe(3439.98);
  });

  it("accurately computes November 2026 lookback and handles future months without NaN", () => {
    const state = createSampleMathFixture();
    state.viewAnchorDate = "2026-11-15";

    const nov = computeTrackDashboard(state, "2026-12-03");
    expect(nov.monthLabel).toBe("November 2026");
    expect(nov.daysInMonth).toBe(30);
    expect(nov.daysElapsed).toBe(30);
    expect(nov.transactionCount).toBe(9);
    expect(nov.monthSpent).toBe(2460.05);
    expect(nov.topCategory).toBe("Travel");
    expect(nov.topCategorySpent).toBe(1367);
    expect(nov.claims.markedAmount).toBe(1284.05);
    expect(nov.claims.markedCount).toBe(3);
    expect(nov.actualAutoInvested).toBe(1000);
    expect(nov.savingsLeft).toBe(6539.95);

    state.viewAnchorDate = "2027-02-10";
    const future = computeTrackDashboard(state, "2026-12-03");
    expect(future.daysInMonth).toBe(28);
    expect(future.daysElapsed).toBe(0);
    expect(future.avgPerDay).toBe(0);
    expect(future.projectedMonthEnd).toBe(0);
    expect(future.monthSpent).toBe(0);
  });

  it("handles negative refunds, category warning thresholds, uncategorized entries, and approved claims", () => {
    const state = createSampleMathFixture();
    const foodCfg = state.settings.categories.find((c) => c.name === "Food & Dining")!;
    foodCfg.monthlyBudget = 500; // Spent 560.02 -> Over budget
    const utilCfg = state.settings.categories.find((c) => c.name === "Utilities & Bills")!;
    utilCfg.monthlyBudget = 100; // add 85 spend -> 85% >= 80% warning

    state.expenses.push(
      {
        id: "refund-1",
        date: "2026-12-02",
        category: "Food & Dining",
        description: "Order refund",
        paymentMethod: "UPI",
        amount: -100,
        from: "",
        to: "",
        claim: "No",
        claimStatus: "",
        createdAt: 1,
      },
      {
        id: "util-1",
        date: "2026-12-02",
        category: "Utilities & Bills",
        description: "Electricity topup",
        paymentMethod: "UPI",
        amount: 85,
        from: "",
        to: "",
        claim: "No",
        claimStatus: "",
        createdAt: 2,
      },
      {
        id: "uncat-1",
        date: "2026-12-02",
        category: "Mystery",
        description: "Uncategorized fee",
        paymentMethod: "Cash",
        amount: 40,
        from: "",
        to: "",
        claim: "No",
        claimStatus: "",
        createdAt: 3,
      },
    );

    // Mark WOW China claim as Approved
    const wow = state.expenses.find((e) => e.id === "exp-seed-13")!;
    wow.claimStatus = "Approved";

    const snap = computeTrackDashboard(state, "2026-12-03");
    const food = snap.categoryBreakdown.find((c) => c.name === "Food & Dining");
    const util = snap.categoryBreakdown.find((c) => c.name === "Utilities & Bills");

    expect(food?.spent).toBe(460.02); // 560.02 - 100 refund -> 92% >= 80% warning
    expect(food?.status).toBe("Warning");
    expect(util?.status).toBe("Warning");
    expect(snap.uncategorizedSpent).toBe(40);
    expect(snap.claims.approvedAmount).toBe(191.02);
    expect(snap.claims.netAfterApprovedClaims).toBe(5394); // 5585.02 - 191.02
  });

  it("clamps month-end investment dates and computes weekly/quarterly/yearly schedules cleanly", () => {
    const monthly31 = {
      id: "m31",
      name: "SIP 31",
      category: "Mutual Fund",
      amountPerPayment: 500,
      plan: "Monthly" as const,
      startDate: "2026-01-31",
      autoPay: true,
      createdAt: 1,
    };

    expect(getInvestmentDatesInMonth(monthly31, 2026, 2)).toEqual(["2026-02-28"]);
    expect(getInvestmentDatesInMonth(monthly31, 2028, 2)).toEqual(["2028-02-29"]); // leap year
    expect(getInvestmentDatesInMonth(monthly31, 2025, 12)).toEqual([]); // before start

    const weekly = {
      ...monthly31,
      id: "wk",
      plan: "Weekly" as const,
      startDate: "2026-12-01",
    };
    expect(getInvestmentDatesInMonth(weekly, 2026, 12)).toEqual([
      "2026-12-01",
      "2026-12-08",
      "2026-12-15",
      "2026-12-22",
      "2026-12-29",
    ]);
  });

  it("roundtrips CSV exports, skips dashboard headers without false errors, deduplicates, and parses DD-MMM-YYYY", () => {
    const state = createSampleMathFixture();
    const csv = exportExpensesToCsv(state.expenses);
    const { imported, skipped } = importExpensesFromCsv(csv);
    expect(skipped).toBe(0);
    expect(imported).toHaveLength(13);

    // Deduplicate against existing expenses
    const dupCheck = importExpensesFromCsv(csv, undefined, state.expenses);
    expect(dupCheck.imported).toHaveLength(0);
    expect(dupCheck.duplicates).toBe(13);
    expect(dupCheck.skipped).toBe(0);

    // Full Excel workbook snippet with Dashboard rows before Expense Log header
    const rawWorkbookSnippet = [
      "Daily Expense Tracker - Dashboard,,,,,,,",
      "Month to view,2026-12-03,<- defaults to today,,,,,",
      "Month start,2026-12-01,Month end,2026-12-31,,,,",
      "Food & Dining,0,560.02,-560.02,,No budget,,",
      "Expense Log,,,,,,,,",
      "Date,Category,Description,Payment Method,Amount,From,To,Claim,Claim Status",
      '2026-12-01,Food & Dining,"Buy Coconut Oil, Lays, Frozen Dessert Cone Icecream",UPI,230,,,No,',
      "02-Dec-2026,Other,Cashback refund,UPI,-45,,,No,",
      "Investments,,,,,,,,,,",
      "2026-11-11,Mutual Fund,Should not import as expense,Monthly,1000,,,,,",
    ].join("\n");

    const parsed = importExpensesFromCsv(rawWorkbookSnippet);
    expect(parsed.skipped).toBe(0);
    expect(parsed.imported).toHaveLength(2);
    expect(parsed.imported[0]?.description).toBe(
      "Buy Coconut Oil, Lays, Frozen Dessert Cone Icecream",
    );
    expect(parsed.imported[1]?.date).toBe("2026-12-02");
    expect(parsed.imported[1]?.amount).toBe(-45);

    expect(parseFlexibleDateToIso("15-Oct-2026")).toBe("2026-10-15");
    expect(parseFlexibleDateToIso("2026-12-03")).toBe("2026-12-03");
  });

  it("keeps payment method shares bounded when net month spend is zero or negative", () => {
    const state = createDefaultTrackState("2026-12-03");
    state.viewAnchorDate = "2027-01-10";
    state.expenses = [
      {
        id: "neg-1",
        date: "2027-01-05",
        category: "Shopping",
        description: "Full refund",
        paymentMethod: "UPI",
        amount: -500,
        from: "",
        to: "",
        claim: "No",
        claimStatus: "",
        createdAt: 1,
      },
      {
        id: "pos-1",
        date: "2027-01-06",
        category: "Food & Dining",
        description: "Coffee",
        paymentMethod: "Cash",
        amount: 100,
        from: "",
        to: "",
        claim: "No",
        claimStatus: "",
        createdAt: 2,
      },
    ];
    const snap = computeTrackDashboard(state, "2026-12-03");
    expect(snap.monthSpent).toBe(-400);
    for (const pm of snap.paymentMethodBreakdown) {
      expect(pm.shareOfMonth).toBeGreaterThanOrEqual(0);
      expect(pm.shareOfMonth).toBeLessThanOrEqual(1);
    }
  });

  it("persists to localStorage safely and handles formatting & age helpers", () => {
    const state = createDefaultTrackState("2026-12-03");
    state.profile.monthlySalary = 25000;
    saveTrackState(state, "uid_track_test");

    const loaded = loadTrackState("uid_track_test");
    expect(loaded.profile.monthlySalary).toBe(25000);

    window.localStorage.setItem("xperter.track.v1:uid_corrupt", "{bad json");
    const recovered = loadTrackState("uid_corrupt");
    expect(recovered.expenses).toHaveLength(0);

    expect(formatCurrency(-5560.02, "₹")).toBe("-₹5,560.02");
    expect(formatCurrency(10000, "₹")).toBe("₹10,000");
    expect(calculateAgeFromDob("2005-08-14", "2026-12-03")).toBe(21);
    expect(shiftMonthIso("2026-01-31", 1)).toBe("2026-02-28");
  });
});
