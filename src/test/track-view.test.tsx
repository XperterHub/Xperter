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

if (typeof Element !== "undefined") {
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn();
  }
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
  }
}

import { Route } from "@/routes/app.page-5";

const TrackPage = (Route as unknown as { component: React.ComponentType }).component;

describe("Track Page (/app/page-5) UI & Workflows", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders Track Overview with Spent & Remaining KPIs, Liquid Glass dropdown categories, and zero cross-page links", async () => {
    const { container } = render(<TrackPage />);

    expect(screen.getByTestId("track-page-root")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Track" })).toBeInTheDocument();

    // Only Spent this month & Remaining this month KPIs remain
    expect(screen.getByText("Spent this month")).toBeInTheDocument();
    expect(screen.getByText("Remaining this month")).toBeInTheDocument();
    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹5,560.02");
    expect(screen.getByTestId("kpi-remaining-month")).toHaveTextContent("₹3,439.98");
    expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹3,439.98");

    // Removed KPI cards, empty Overview banner, & warning threshold copy must be absent
    expect(screen.queryByText("Monthly budget")).toBeNull();
    expect(screen.queryByText("Avg per day so far")).toBeNull();
    expect(screen.queryByText("Top category")).toBeNull();
    expect(screen.queryByText(/Amber warning/i)).toBeNull();
    expect(screen.queryByText(/No expenses in/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /Add Expense/i })).toBeNull();

    // Category Budgets & Spend starts collapsed as a clean dropdown panel
    const toggleBtn = screen.getByTestId("category-budgets-dropdown-toggle");
    expect(toggleBtn).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("category-budgets-dropdown-panel")).toBeNull();

    // Expanding shows active category spend rows
    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByTestId("category-budgets-dropdown-panel");
    expect(within(panel).getByText("Food & Dining")).toBeInTheDocument();
    expect(within(panel).getByText("Other")).toBeInTheDocument();

    // Selecting a single category via dropdown switches to focused detail view
    fireEvent.click(screen.getByTestId("category-budgets-select"));
    const foodOption = await screen.findByRole("option", { name: /Food & Dining/i });
    fireEvent.click(foodOption);
    expect(within(screen.getByTestId("category-budgets-dropdown-panel")).getByRole("button", { name: /Inspect Ledger/i })).toBeInTheDocument();

    // Uses Xperter frost-panel & Liquid Glass lens animation classes
    expect(container.querySelector(".frost-panel.box-lens-open")).not.toBeNull();

    // Never interconnects to other workspace pages
    const links = container.querySelectorAll("a[href]");
    expect(links.length).toBe(0);
  });

  it("switches months to November 2026 and updates Spent & Remaining KPIs cleanly", () => {
    render(<TrackPage />);

    // Switch to future empty month -> empty Overview banner & Add Expense button must stay absent
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.queryByText(/No expenses in/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /Add Expense/i })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
    expect(screen.getByTestId("track-active-month")).toHaveTextContent("November 2026");
    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹2,460.05");
    expect(screen.getByTestId("kpi-remaining-month")).toHaveTextContent("₹6,539.95");
    expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹6,539.95");
  });

  it("reveals Travel From/To fields only when Travel category is selected, logs expenses & refunds, and recalculates totals", async () => {
    render(<TrackPage />);

    fireEvent.click(screen.getByTestId("track-add-expense-btn"));
    const modal = await screen.findByTestId("track-expense-dialog");
    expect(modal).toHaveClass("settings-popover");

    // Non-travel default hides From/To destination fields & Saved Places
    expect(within(modal).queryByTestId("travel-destination-fields")).toBeNull();
    expect(within(modal).queryByText(/Saved Places/i)).toBeNull();

    // Empty submit shows accessible error summary
    fireEvent.click(within(modal).getByTestId("save-expense-btn"));
    expect(within(modal).getByRole("alert")).toBeInTheDocument();

    // Switching category to Travel reveals From and To inputs
    fireEvent.click(within(modal).getByRole("combobox", { name: "Category" }));
    const travelOption = await screen.findByRole("option", { name: "Travel" });
    fireEvent.click(travelOption);

    const travelFields = await within(modal).findByTestId("travel-destination-fields");
    fireEvent.change(within(travelFields).getByLabelText("From"), { target: { value: "Home" } });
    fireEvent.change(within(travelFields).getByLabelText("To"), { target: { value: "Airport" } });

    // Switching away from Travel hides From/To destination fields again
    fireEvent.click(within(modal).getByRole("combobox", { name: "Category" }));
    fireEvent.click(await screen.findByRole("option", { name: "Food & Dining" }));
    await waitFor(
      () => {
        expect(within(modal).queryByTestId("travel-destination-fields")).toBeNull();
      },
      { timeout: 3000 },
    );

    // Switch back to Travel before saving
    fireEvent.click(within(modal).getByRole("combobox", { name: "Category" }));
    fireEvent.click(await screen.findByRole("option", { name: "Travel" }));
    const restoredTravelFields = await within(modal).findByTestId("travel-destination-fields");
    fireEvent.change(within(restoredTravelFields).getByLabelText("From"), { target: { value: "Home" } });
    fireEvent.change(within(restoredTravelFields).getByLabelText("To"), { target: { value: "Airport" } });

    // Fill amount & description and save
    fireEvent.change(within(modal).getByLabelText(/Amount/i), { target: { value: "440" } });
    fireEvent.change(within(modal).getByLabelText("Description"), {
      target: { value: "Airport Cab" },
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
    expect(within(refundModal).queryByTestId("travel-destination-fields")).toBeNull();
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

  it("supports switching across Expenses, Daily, Investments, and Settings without Warning Threshold or Saved Places", async () => {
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

    // Settings tab -> verify removed sections + compact Currency + slide-gated Category Budgets
    fireEvent.click(screen.getByTestId("track-tab-settings"));
    expect(screen.queryByText(/Warning Threshold/i)).toBeNull();
    expect(screen.queryByText(/Saved Places/i)).toBeNull();
    expect(screen.getByRole("radiogroup", { name: "Currency symbol" })).toBeInTheDocument();

    // Category Budgets list starts hidden behind the slide switch
    expect(screen.queryByTestId("category-budgets-panel")).toBeNull();
    fireEvent.click(screen.getByTestId("category-budgets-switch"));
    expect(await screen.findByTestId("category-budgets-panel")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Monthly Salary/i), {
      target: { value: "20000" },
    });
    expect(screen.getByTestId("profile-annual-salary")).toHaveTextContent("₹2,40,000");
    fireEvent.click(screen.getByTestId("save-profile-btn"));
    fireEvent.click(screen.getByTestId("apply-salary-pct-btn"));
    expect(screen.getByTestId("settings-total-budget")).toHaveTextContent("₹13,320");

    // Switch currency symbol cleanly via compact bar
    fireEvent.click(screen.getByRole("radio", { name: "$" }));
    expect(screen.getByTestId("profile-annual-salary")).toHaveTextContent("$240,000");
  });

  it("preserves decimal/empty numeric editing, auto-syncs valid salary edits across tabs, supports pre-toggled refund sign, and retains Expenses filters across month updates", async () => {
    render(<TrackPage />);

    // 1. Settings: enable Category Budgets slide switch, then verify decimal 1.6% edit works cleanly
    fireEvent.click(screen.getByTestId("track-tab-settings"));
    fireEvent.click(screen.getByTestId("category-budgets-switch"));
    await screen.findByTestId("category-budgets-panel");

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
    fireEvent.click(screen.getByTestId("track-tab-overview"));
    expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹23,439.98");

    // 3. Expenses: Add Entry button removed, search bar aligned, switching to All months stays intact via header Log Expense
    fireEvent.click(screen.getByTestId("track-tab-expenses"));
    expect(screen.queryByRole("button", { name: /Add Entry/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /All months/i }));
    const searchInput = screen.getByLabelText("Search expenses") as HTMLInputElement;
    fireEvent.change(searchInput, { target: { value: "Train" } });

    fireEvent.click(screen.getByTestId("track-add-expense-btn"));
    const modal = await screen.findByTestId("track-expense-dialog");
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

    expect((screen.getByLabelText("Search expenses") as HTMLInputElement).value).toBe("Train");
    expect(screen.getByText("Train ticket refund")).toBeInTheDocument();
  });

  it("supports switching Manual & Auto inside Log Expense, auto-sorting single & bulk receipts with Company Claim, and removing Manual/Auto friction", async () => {
    render(<TrackPage />);

    fireEvent.click(screen.getByTestId("track-add-expense-btn"));
    const modal = await screen.findByTestId("track-expense-dialog");

    // Manual & Auto tabs live inside Log Expense popup
    const manualTab = within(modal).getByTestId("expense-mode-manual");
    const autoTab = within(modal).getByTestId("expense-mode-auto");
    expect(manualTab).toHaveAttribute("aria-selected", "true");
    expect(within(modal).getByTestId("manual-company-claim-switch")).toBeInTheDocument();

    fireEvent.click(autoTab);
    expect(autoTab).toHaveAttribute("aria-selected", "true");
    const autoPanel = await within(modal).findByTestId("expense-auto-panel");

    // Auto upload area retains ONLY the Upload Receipt button (removes Bulk Upload, helper text & Auto-log toggle)
    expect(within(autoPanel).getByTestId("auto-single-upload-btn")).toBeInTheDocument();
    expect(within(autoPanel).queryByTestId("auto-bulk-upload-btn")).toBeNull();
    expect(within(autoPanel).queryByTestId("auto-instant-submit-switch")).toBeNull();
    expect(within(autoPanel).queryByText(/Drop Images, PDF, TXT/i)).toBeNull();
    expect(within(autoPanel).queryByText(/Auto-log on upload/i)).toBeNull();

    // Company Claim switch exists in Auto mode too
    const autoClaimSwitch = within(autoPanel).getByTestId("auto-company-claim-switch");
    fireEvent.click(autoClaimSwitch);

    // Upload receipt files -> automatically sorted into category, method, amount & stamped Claim: Yes
    const receiptA = new File(
      ["Swiggy Dinner Bowl\nDate: 2026-12-03\nPaid via UPI\nTotal: ₹290"],
      "swiggy_dinner.txt",
      { type: "text/plain" },
    );
    const receiptB = new File(
      ["IndiGo Flight Receipt\nDate: 2026-12-03\nFrom: BLR\nTo: HYD\nCredit Card\nAmount Paid: ₹2100"],
      "indigo_flight.txt",
      { type: "text/plain" },
    );

    const fileInput = within(autoPanel).getByTestId("auto-single-file-input") as HTMLInputElement;
    expect(fileInput.multiple).toBe(true);
    fireEvent.change(fileInput, { target: { files: [receiptA, receiptB] } });

    const queue = await within(autoPanel).findByTestId("auto-parsed-queue");
    expect(within(queue).getByText("Auto-Sorted Entries (2)")).toBeInTheDocument();
    expect(within(queue).getByDisplayValue("Swiggy Dinner Bowl")).toBeInTheDocument();
    expect(within(queue).getByDisplayValue("290")).toBeInTheDocument();
    expect(within(queue).getByDisplayValue("BLR")).toBeInTheDocument();
    expect(within(queue).getByDisplayValue("HYD")).toBeInTheDocument();

    fireEvent.click(within(autoPanel).getByTestId("save-auto-expenses-btn"));

    await waitFor(() => {
      expect(screen.queryByTestId("track-expense-dialog")).toBeNull();
    });

    // December total rises from 5560.02 + 290 + 2100 = 7950.02
    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹7,950.02");
  });
});
