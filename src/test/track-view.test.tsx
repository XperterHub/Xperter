import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

import { Route } from "@/routes/app.page-5";

const TrackPage = (Route as unknown as { component: React.ComponentType }).component;

describe("Track Page (/app/page-5) UI & Workflows", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders Track Overview with Liquid Glass panels, Excel data, and zero cross-page links", () => {
    const { container } = render(<TrackPage />);

    expect(screen.getByTestId("track-page-root")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Track" })).toBeInTheDocument();
    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹5,560.02");
    expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹3,439.98");
    expect(screen.getByTestId("kpi-top-category")).toHaveTextContent("Other");

    // Uses Xperter frost-panel & Liquid Glass lens animation classes
    expect(container.querySelector(".frost-panel.box-lens-open")).not.toBeNull();

    // Never interconnects to other workspace pages
    const links = container.querySelectorAll("a[href]");
    expect(links.length).toBe(0);
  });

  it("switches months to November 2026 and updates KPIs and Daily Spending", () => {
    render(<TrackPage />);

    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByTestId("track-active-month")).toHaveTextContent("November 2026");
    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹2,460.05");
    expect(screen.getByTestId("kpi-top-category")).toHaveTextContent("Travel");
    expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹6,539.95");
  });

  it("validates, adds a new expense and negative refund via Liquid Glass modal, and recalculates totals", async () => {
    render(<TrackPage />);

    fireEvent.click(screen.getByTestId("track-add-expense-btn"));
    const modal = await screen.findByTestId("track-expense-dialog");
    expect(modal).toHaveClass("settings-popover");

    // Empty submit shows accessible error summary
    fireEvent.click(within(modal).getByTestId("save-expense-btn"));
    expect(within(modal).getByRole("alert")).toBeInTheDocument();

    // Fill valid expense
    fireEvent.change(within(modal).getByLabelText(/Amount/i), { target: { value: "440" } });
    fireEvent.change(within(modal).getByLabelText("Description"), {
      target: { value: "Dinner with friends" },
    });
    fireEvent.click(within(modal).getByTestId("save-expense-btn"));

    await waitFor(() => {
      expect(screen.queryByTestId("track-expense-dialog")).toBeNull();
    });

    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹6,000.02");
    expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹2,999.98");

    // Add a negative refund via Daily tab's Day Detail Modal
    fireEvent.click(screen.getByTestId("track-tab-daily"));
    fireEvent.click(screen.getByTestId("daily-row-2026-12-01"));
    const logOnDayBtn = await screen.findByRole("button", { name: /Log on 12-01/i });
    fireEvent.click(logOnDayBtn);

    const refundModal = await screen.findByTestId("track-expense-dialog");
    fireEvent.change(within(refundModal).getByLabelText(/Amount/i), { target: { value: "100" } });
    fireEvent.click(within(refundModal).getByRole("button", { name: "Mark Refund" }));
    fireEvent.change(within(refundModal).getByLabelText("Description"), {
      target: { value: "Cashback Refund" },
    });
    fireEvent.click(within(refundModal).getByTestId("save-expense-btn"));

    await waitFor(() => {
      expect(screen.queryByTestId("track-expense-dialog")).toBeNull();
    });

    fireEvent.click(screen.getByTestId("track-tab-overview"));
    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹5,900.02");
  });

  it("supports switching across Expenses, Daily, Investments, and Settings tabs", async () => {
    render(<TrackPage />);

    // Review Claims click-through from Overview -> Expenses
    fireEvent.click(screen.getByRole("button", { name: "Review Claims" }));
    expect(screen.getByText("Buy lunch from WOW! China for Dinner")).toBeInTheDocument();

    // Daily tab
    fireEvent.click(screen.getByTestId("track-tab-daily"));
    expect(screen.getByTestId("daily-row-2026-12-11")).toHaveTextContent("₹1,000");

    // Investments tab -> toggle auto-pay off
    fireEvent.click(screen.getByTestId("track-tab-invest"));
    expect(screen.getByTestId("track-invest-deducted")).toHaveTextContent("₹1,000");
    const autoPaySwitch = screen.getByRole("switch", {
      name: "Toggle auto-pay for HDFC Nifty 50 Index Fund",
    });
    fireEvent.click(autoPaySwitch);
    expect(screen.getByTestId("track-invest-deducted")).toHaveTextContent("₹0");
    expect(screen.getByTestId("salary-after-investments")).toHaveTextContent("₹10,000");

    // Settings tab -> update monthly salary to 20000 and apply % of salary budgets (66.6% of 20000 = 13320)
    fireEvent.click(screen.getByTestId("track-tab-settings"));
    fireEvent.change(screen.getByLabelText(/Monthly Salary/i), {
      target: { value: "20000" },
    });
    expect(screen.getByTestId("profile-annual-salary")).toHaveTextContent("₹2,40,000");
    fireEvent.click(screen.getByTestId("save-profile-btn"));
    fireEvent.click(screen.getByTestId("apply-salary-pct-btn"));
    expect(screen.getByTestId("settings-total-budget")).toHaveTextContent("₹13,320");
  });

  it("preserves decimal/empty numeric editing, auto-syncs valid salary edits across tabs, supports pre-toggled refund sign, and retains Expenses filters across month updates", async () => {
    render(<TrackPage />);

    // 1. Settings: clearing 0 and typing decimal 1.6% works without snapping
    fireEvent.click(screen.getByTestId("track-tab-settings"));
    const foodPctInput = screen.getByLabelText("Food & Dining salary percent") as HTMLInputElement;
    fireEvent.focus(foodPctInput);
    fireEvent.change(foodPctInput, { target: { value: "" } });
    expect(foodPctInput.value).toBe("");
    fireEvent.change(foodPctInput, { target: { value: "1." } });
    expect(foodPctInput.value).toBe("1.");
    fireEvent.change(foodPctInput, { target: { value: "1.6" } });
    expect(foodPctInput.value).toBe("1.6");
    fireEvent.blur(foodPctInput);

    // 2. Settings Income: negative salary shows validation error; valid edit auto-syncs on tab change
    const salaryInput = screen.getByLabelText(/Monthly Salary/i) as HTMLInputElement;
    fireEvent.focus(salaryInput);
    fireEvent.change(salaryInput, { target: { value: "-500" } });
    fireEvent.click(screen.getByTestId("save-profile-btn"));
    expect(screen.getByText("Monthly salary cannot be negative.")).toBeInTheDocument();

    fireEvent.change(salaryInput, { target: { value: "30000" } });
    // Switch directly to Overview WITHOUT clicking Save -> auto-syncs 30000
    fireEvent.click(screen.getByTestId("track-tab-overview"));
    expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹23,439.98");

    // 3. Expenses: switching to All months and searching stays intact even after logging a November expense
    fireEvent.click(screen.getByTestId("track-tab-expenses"));
    fireEvent.click(screen.getByRole("button", { name: /All months/i }));
    const searchInput = screen.getByLabelText("Search expenses") as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: "Train" } });

    fireEvent.click(screen.getByRole("button", { name: /Add Entry/i }));
    const modal = await screen.findByTestId("track-expense-dialog");
    // Toggle Mark Refund BEFORE typing amount
    fireEvent.click(within(modal).getByRole("button", { name: "Mark Refund" }));
    expect(within(modal).getByRole("button", { name: "Refund (-)" })).toBeInTheDocument();

    fireEvent.change(within(modal).getByLabelText("Date"), { target: { value: "2026-11-22" } });
    fireEvent.change(within(modal).getByLabelText(/Amount/i), { target: { value: "-150" } });
    fireEvent.change(within(modal).getByLabelText("Description"), {
      target: { value: "Train ticket refund" },
    });
    fireEvent.click(within(modal).getByTestId("save-expense-btn"));

    await waitFor(() => {
      expect(screen.queryByTestId("track-expense-dialog")).toBeNull();
    });

    // All months scope and search query ("Train") must remain intact
    expect((screen.getByLabelText("Search expenses") as HTMLInputElement).value).toBe("Train");
    expect(screen.getByText("Train ticket refund")).toBeInTheDocument();
  });
});
