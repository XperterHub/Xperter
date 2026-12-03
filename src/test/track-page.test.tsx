import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

import { APP_PAGES } from "@/lib/config";
import {
  computeTrackDashboard,
  createDefaultTrackState,
  exportTrackExpensesCsv,
  formatTrackMoney,
  getInvestmentOccurrencesInMonth,
  parseTrackCsvImport,
} from "@/lib/track-store";
import { Route } from "@/routes/app.page-5";

const TrackPage = (Route as any).component as React.ComponentType;

describe("Track (/app/page-5) domain & UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renames Page 5 from Facet to Track and marks it live without disturbing other pages", () => {
    const page5 = APP_PAGES.find((p) => p.to === "/app/page-5");
    expect(page5).toBeDefined();
    expect(page5?.label).toBe("Track");
    expect(page5?.live).toBe(true);

    expect(APP_PAGES.find((p) => p.to === "/app/messages")?.label).toBe("Messages");
    expect(APP_PAGES.find((p) => p.to === "/app/page-2")?.label).toBe("Cloudup");
    expect(APP_PAGES.find((p) => p.to === "/app/page-3")?.label).toBe("Task");
    expect(APP_PAGES.find((p) => p.to === "/app/page-4")?.label).toBe("Vault");
    expect(APP_PAGES.find((p) => p.to === "/app/page-6")?.label).toBe("Halo");
  });

  it("computes December 2026 Excel metrics accurately with clean rounding", () => {
    const state = createDefaultTrackState();
    const summary = computeTrackDashboard(state, "2026-12", "2026-12-03");

    expect(summary.todaySpent).toBe(0);
    expect(summary.weekSpent).toBe(5560.02);
    expect(summary.monthSpent).toBe(5560.02);
    expect(summary.daysInMonth).toBe(31);
    expect(summary.daysElapsed).toBe(3);
    expect(summary.avgPerDay).toBe(1853.34);
    expect(summary.projectedMonthEnd).toBe(57453.54);
    expect(summary.topCategory).toBe("Other");
    expect(summary.transactionCount).toBe(4);

    expect(summary.cashFlow.salary).toBe(10000);
    expect(summary.cashFlow.invested).toBe(1000);
    expect(summary.cashFlow.availableAfterInvestments).toBe(9000);
    expect(summary.cashFlow.savingsLeft).toBe(3439.98);
    expect(summary.cashFlow.savingsRatePct).toBe(34.4);

    expect(summary.claims.markedAmount).toBe(191.02);
    expect(summary.claims.appliedCount).toBe(1);
    expect(summary.claims.netAfterApproved).toBe(5560.02);

    const dec11 = summary.dailyLedger.find((r) => r.date === "2026-12-11");
    expect(dec11?.invested).toBe(1000);
    expect(dec11?.balanceLeft).toBe(3439.98);
  });

  it("clamps monthly recurring investment dates cleanly on shorter months", () => {
    const occs = getInvestmentOccurrencesInMonth(
      {
        id: "inv_feb",
        name: "Month End SIP",
        category: "Mutual Fund",
        amountPerPayment: 500,
        plan: "Monthly",
        startDate: "2026-01-31",
        autoPay: true,
      },
      "2026-02",
    );
    expect(occs).toEqual([{ date: "2026-02-28", amount: 500 }]);
  });

  it("exports and imports expense CSV rows with deduplication and refunds", () => {
    const state = createDefaultTrackState();
    const csv = [
      exportTrackExpensesCsv(state.expenses),
      "2026-12-02,Shopping,Jacket Refund,UPI,-250,,,No,",
    ].join("\n");

    const parsed = parseTrackCsvImport(csv, state);
    expect(parsed.expensesAdded).toBe(1);
    expect(parsed.nextState.expenses[0]?.amount).toBe(-250);
    expect(formatTrackMoney(5560.02, "₹")).toBe("₹5,560.02");
  });

  it("renders Track tabs smoothly, opens animated Add Expense modal, and updates totals", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 3, 12, 0, 0));

    try {
      render(<TrackPage />);

      expect(screen.getByTestId("track-page-root")).toBeInTheDocument();
      expect(screen.getByTestId("track-active-month")).toHaveTextContent("December 2026");
      expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹5,560.02");
      expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹3,439.98");

      // Cards use Settings lens animation
      expect(screen.getByTestId("track-kpi-month-spent").closest(".box-lens-open")).not.toBeNull();

      // Open Add Expense popup dialog
      fireEvent.click(screen.getByTestId("track-add-expense-btn"));
      const expDialog = screen.getByTestId("track-expense-dialog");
      expect(expDialog).toHaveClass("settings-popover");

      fireEvent.change(within(expDialog).getByPlaceholderText("0.00"), {
        target: { value: "400" },
      });
      fireEvent.change(within(expDialog).getByPlaceholderText("What was this for?"), {
        target: { value: "Metro Pass" },
      });
      fireEvent.click(within(expDialog).getByRole("button", { name: "Save Expense" }));

      expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹5,960.02");
      expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹3,039.98");

      // Switch to Expenses, Daily, and Invest tabs
      fireEvent.click(screen.getByTestId("track-tab-expenses"));
      expect(screen.getByText("Metro Pass")).toBeInTheDocument();

      fireEvent.click(screen.getByTestId("track-tab-daily"));
      expect(screen.getByText(/Daily Spending — December 2026/i)).toBeInTheDocument();

      fireEvent.click(screen.getByTestId("track-tab-invest"));
      expect(screen.getByTestId("track-invest-deducted")).toHaveTextContent("₹1,000");

      // Toggle HDFC Nifty 50 auto-pay off -> deduction drops to 0
      fireEvent.click(
        screen.getByRole("switch", { name: /Toggle auto-pay for HDFC Nifty 50 Index Fund/i }),
      );
      expect(screen.getByTestId("track-invest-deducted")).toHaveTextContent("₹0");

      // Switch back to previous month (November 2026)
      fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
      expect(screen.getByTestId("track-active-month")).toHaveTextContent("November 2026");
    } finally {
      vi.useRealTimers();
    }
  });
});
