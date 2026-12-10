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
import { createDefaultTrackState, saveTrackState } from "@/lib/track-tracker";

const TrackPage = (Route as unknown as { component: React.ComponentType }).component;

function seedTrackWorkflowFixture() {
  const base = createDefaultTrackState("2026-12-03");
  saveTrackState({
    ...base,
    viewAnchorDate: "2026-12-03",
    profile: { ...base.profile, monthlySalary: 10000 },
    expenses: [
      { id: "e-nov-1", date: "2026-11-17", category: "Travel", description: "Train ticket", paymentMethod: "UPI", amount: 839, from: "Station A", to: "Station B", claim: "Yes", claimStatus: "Applied", createdAt: 1794873600000 },
      { id: "e-nov-2", date: "2026-11-17", category: "Food & Dining", description: "Food Expense", paymentMethod: "UPI", amount: 274.05, from: "", to: "", claim: "Yes", claimStatus: "Applied", createdAt: 1794873660000 },
      { id: "e-nov-3", date: "2026-11-17", category: "Travel", description: "Metro ride", paymentMethod: "UPI", amount: 175, from: "Station B", to: "Office", claim: "No", claimStatus: "", createdAt: 1794873720000 },
      { id: "e-nov-4", date: "2026-11-19", category: "Travel", description: "Campus cab", paymentMethod: "UPI", amount: 353, from: "Home", to: "Campus", claim: "No", claimStatus: "", createdAt: 1795046400000 },
      { id: "e-nov-5", date: "2026-11-20", category: "Utilities & Bills", description: "Utilities", paymentMethod: "UPI", amount: 78, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1795132800000 },
      { id: "e-nov-6", date: "2026-11-24", category: "Other", description: "Gift", paymentMethod: "UPI", amount: 300, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1795478400000 },
      { id: "e-nov-7", date: "2026-11-24", category: "Food & Dining", description: "Team dinner", paymentMethod: "UPI", amount: 200, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1795478460000 },
      { id: "e-nov-8", date: "2026-11-28", category: "Other", description: "Decor item", paymentMethod: "UPI", amount: 70, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1795824000000 },
      { id: "e-nov-9", date: "2026-11-28", category: "Food & Dining", description: "Breakfast order", paymentMethod: "UPI", amount: 171, from: "", to: "", claim: "Yes", claimStatus: "Applied", createdAt: 1795824060000 },
      { id: "e-dec-1", date: "2026-12-01", category: "Other", description: "Family transfer", paymentMethod: "UPI", amount: 5000, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1796083200000 },
      { id: "e-dec-2", date: "2026-12-01", category: "Food & Dining", description: "Groceries & snacks", paymentMethod: "UPI", amount: 230, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1796083260000 },
      { id: "e-dec-3", date: "2026-12-01", category: "Food & Dining", description: "Bakery sweets", paymentMethod: "UPI", amount: 139, from: "", to: "", claim: "No", claimStatus: "", createdAt: 1796083320000 },
      { id: "e-dec-4", date: "2026-12-01", category: "Food & Dining", description: "Buy lunch from WOW! China for Dinner", paymentMethod: "UPI", amount: 191.02, from: "", to: "", claim: "Yes", claimStatus: "Applied", createdAt: 1796083380000 },
    ],
    investments: [
      { id: "i-1", name: "HDFC Nifty 50 Index Fund", category: "Mutual Fund", amountPerPayment: 1000, plan: "Monthly", startDate: "2026-11-11", autoPay: true, createdAt: 1794355200000 },
    ],
  });
}

describe("Track Page (/app/page-5) UI & Workflows", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders a clean ₹0 Track ledger with zero fake data on initial empty load", () => {
    render(<TrackPage />);
    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹0");
    expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹0");
  });

  it("renders Track Overview with unified Spent & Remaining pulse, wide Graph Viewer dropdown, and zero cross-page links", async () => {
    seedTrackWorkflowFixture();
    const { container } = render(<TrackPage />);

    expect(screen.getByTestId("track-page-root")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Track" })).toBeInTheDocument();

    // "05 — Track" eyebrow is removed and only the single Month Switcher displays "December 2026"
    expect(screen.queryByText(/05\s*—\s*Track/i)).toBeNull();
    expect(screen.getAllByText("December 2026")).toHaveLength(1);
    expect(screen.getByTestId("month-picker-trigger")).toHaveTextContent("December 2026");

    // Cash-Flow Triad renders Salary, Invested, and Savings left cleanly
    expect(screen.getByText("Salary")).toBeInTheDocument();
    expect(screen.getByText("Invested")).toBeInTheDocument();
    expect(screen.getByText("Savings left")).toBeInTheDocument();

    // Daily & Settings tabs are removed from Track sub-navigation (Settings lives in Account)
    expect(screen.queryByTestId("track-tab-daily")).toBeNull();
    expect(screen.queryByTestId("track-tab-settings")).toBeNull();
    expect(screen.getByTestId("track-tab-overview")).toBeInTheDocument();
    expect(screen.getByTestId("track-tab-expenses")).toBeInTheDocument();
    expect(screen.getByTestId("track-tab-invest")).toBeInTheDocument();

    // Unified Spent this month & Remaining this month KPIs remain
    expect(screen.getByText("Spent this month")).toBeInTheDocument();
    expect(screen.getByText("Remaining this month")).toBeInTheDocument();
    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹5,560.02");
    expect(screen.getByTestId("kpi-remaining-month")).toHaveTextContent("₹3,439.98");
    expect(screen.getByTestId("track-kpi-savings-left")).toHaveTextContent("₹3,439.98");

    // Removed sections must all be absent
    expect(screen.queryByText(/Category Budgets/i)).toBeNull();
    expect(screen.queryByText(/Monthly Cash Flow/i)).toBeNull();
    expect(screen.queryByText("Monthly budget")).toBeNull();
    expect(screen.queryByText("Avg per day so far")).toBeNull();
    expect(screen.queryByText("Top category")).toBeNull();
    expect(screen.queryByText(/Amber warning/i)).toBeNull();
    expect(screen.queryByText(/No expenses in/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /Add Expense/i })).toBeNull();

    // Wide Graph Viewer defaults to Daily Spend & Remaining Balance and switches cleanly via dropdown
    const graphViewer = screen.getByTestId("track-graph-viewer");
    expect(
      within(graphViewer).getByRole("heading", { name: "Daily Spend & Remaining Balance" }),
    ).toBeInTheDocument();
    // Separate Payment Methods card is removed from Overview
    expect(within(graphViewer).queryByRole("heading", { name: "Payment Methods" })).toBeNull();

    // Switch dropdown -> Payment Methods
    fireEvent.click(within(graphViewer).getByTestId("graph-viewer-select"));
    fireEvent.click(await screen.findByRole("option", { name: /Payment Methods/i }));
    expect(
      within(graphViewer).getByRole("heading", { name: "Payment Methods" }),
    ).toBeInTheDocument();
    expect(within(graphViewer).getByText("UPI")).toBeInTheDocument();
    expect(within(graphViewer).getByText("Credit Card")).toBeInTheDocument();

    // Switch dropdown -> Spending by Category -> clicking active category pill navigates to filtered Expenses
    fireEvent.click(within(graphViewer).getByTestId("graph-viewer-select"));
    fireEvent.click(await screen.findByRole("option", { name: /Spending by Category/i }));
    expect(
      within(graphViewer).getByRole("heading", { name: "Spending by Category" }),
    ).toBeInTheDocument();
    const foodPill = within(graphViewer).getByRole("button", { name: /Food & Dining/i });
    expect(within(graphViewer).getByRole("button", { name: /Other/i })).toBeInTheDocument();

    // Uses plain borderless workspace layout without an outer card box
    const trackSurface = screen.getByTestId("track-workspace-surface");
    expect(trackSurface.className).toContain("plain-stage");
    expect(trackSurface.className).not.toContain("frost-panel");
    expect(container.querySelector(".frost-panel.box-lens-open")).toBeNull();

    // Never interconnects to other workspace pages
    const links = container.querySelectorAll("a[href]");
    expect(links.length).toBe(0);

    // Navigating via category pill filters Expenses cleanly
    fireEvent.click(foodPill);
    expect(screen.getByText("Buy lunch from WOW! China for Dinner")).toBeInTheDocument();
  });

  it("switches months to November 2026 and updates Spent & Remaining KPIs cleanly", () => {
    seedTrackWorkflowFixture();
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
    seedTrackWorkflowFixture();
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
      { timeout: 5000 },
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

    // Add a negative refund via Log Expense modal
    fireEvent.click(screen.getByTestId("track-add-expense-btn"));
    const refundModal = await screen.findByTestId("track-expense-dialog");
    expect(within(refundModal).queryByTestId("travel-destination-fields")).toBeNull();
    fireEvent.change(within(refundModal).getByLabelText("Date"), { target: { value: "2026-12-01" } });
    fireEvent.change(within(refundModal).getByLabelText(/Amount/i), { target: { value: "100" } });
    fireEvent.click(within(refundModal).getByRole("button", { name: "Mark Refund" }));
    fireEvent.change(within(refundModal).getByLabelText("Description"), {
      target: { value: "Cashback Refund" },
    });
    fireEvent.click(within(refundModal).getByTestId("save-expense-btn"));

    await waitFor(() => {
      expect(screen.queryByTestId("track-expense-dialog")).toBeNull();
    });

    expect(screen.getByTestId("track-kpi-month-spent")).toHaveTextContent("₹5,900.02");
  });

  it("supports switching across Expenses and Investments without Settings or Daily", async () => {
    seedTrackWorkflowFixture();
    render(<TrackPage />);

    expect(screen.queryByTestId("track-tab-settings")).toBeNull();

    // Review Claims click-through from Overview -> Expenses
    fireEvent.click(screen.getByRole("button", { name: "Review Claims" }));
    expect(screen.getByText("Buy lunch from WOW! China for Dinner")).toBeInTheDocument();

    // Investments tab -> toggle auto-pay off
    fireEvent.click(screen.getByTestId("track-tab-invest"));
    expect(screen.getByTestId("track-invest-deducted")).toHaveTextContent("₹1,000");
    const autoPaySwitch = screen.getByRole("switch", {
      name: "Toggle auto-pay for HDFC Nifty 50 Index Fund",
    });
    fireEvent.click(autoPaySwitch);
    expect(screen.getByTestId("track-invest-deducted")).toHaveTextContent("₹0");
    expect(screen.getByTestId("salary-after-investments")).toHaveTextContent("₹10,000");
  });

  it("supports pre-toggled refund sign and retains Expenses filters across month updates", async () => {
    seedTrackWorkflowFixture();
    render(<TrackPage />);

    // Expenses: Add Entry button removed, search bar aligned, switching to All months stays intact via header Log Expense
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
    seedTrackWorkflowFixture();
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

    const queue = await within(autoPanel).findByTestId("auto-parsed-queue", {}, { timeout: 5000 });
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
