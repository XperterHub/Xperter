import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { animateLiquidModeSwap } from "./track-motion";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  PiggyBank,
  Plus,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  playSettingsLiquidSound,
  triggerSettingsHaptic,
} from "@/components/SettingsControl";
import {
  computeTrackDashboard,
  createDefaultTrackState,
  formatCurrency,
  formatReadableDate,
  getTodayIso,
  loadTrackState,
  parseIsoDate,
  saveTrackState,
  shiftMonthIso,
  type ClaimStatus,
  type TrackExpense,
  type TrackInvestment,
  type TrackStoreState,
} from "@/lib/track-tracker";
import { TrackOverviewTab, type TrackTabKey } from "./TrackOverviewTab";
import { TrackExpensesTab, type ClaimFilterOption } from "./TrackExpensesTab";
import { TrackInvestmentsTab } from "./TrackInvestmentsTab";
import {
  getTrackDriveStatus,
  syncExpensesLedgerToTrackDrive,
  uploadReceiptFileToTrackDrive,
} from "@/lib/track-receipts";
import {
  ExpenseModal,
  InvestmentModal,
  TrackConfirmDialog,
  type AutoBatchExpenseItem,
} from "./TrackModals";

const TRACK_TABS: { key: TrackTabKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "expenses", label: "Expenses", icon: Receipt },
  { key: "investments", label: "Investments", icon: PiggyBank },
];

export function TrackView() {
  const [state, setState] = useState<TrackStoreState>(() => createDefaultTrackState());
  const stateRef = useRef(state);
  stateRef.current = state;
  const [activeTab, setActiveTab] = useState<TrackTabKey>("overview");
  const tabPanelRef = useRef<HTMLDivElement>(null);
  const tabPrevHeightRef = useRef<number | null>(null);
  const tabDirectionRef = useRef<number>(1);
  const hasSwitchedTabRef = useRef(false);
  const [monthPopoverOpen, setMonthPopoverOpen] = useState(false);

  // Filters passed between Overview -> Expenses
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<string>("all");
  const [expenseClaimFilter, setExpenseClaimFilter] = useState<ClaimFilterOption>("all");

  // Modal states
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<TrackExpense | null>(null);
  const [expenseDefaultDate, setExpenseDefaultDate] = useState<string>(() => getTodayIso());

  const [investmentModalOpen, setInvestmentModalOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<TrackInvestment | null>(null);

  const [pendingDeleteExpense, setPendingDeleteExpense] = useState<TrackExpense | null>(null);
  const [pendingDeleteInvestment, setPendingDeleteInvestment] =
    useState<TrackInvestment | null>(null);

  // Hydrate standalone Track state on mount & when Account updates settings
  useEffect(() => {
    const syncState = () => {
      const next = loadTrackState();
      stateRef.current = next;
      setState(next);
    };
    syncState();
    window.addEventListener("xperter-track-updated", syncState);
    window.addEventListener("storage", syncState);
    return () => {
      window.removeEventListener("xperter-track-updated", syncState);
      window.removeEventListener("storage", syncState);
    };
  }, []);

  const updateState = useCallback((updater: (prev: TrackStoreState) => TrackStoreState) => {
    const next = updater(stateRef.current);
    stateRef.current = next;
    saveTrackState(next);
    setState(next);
  }, []);

  const todayIso = useMemo(() => getTodayIso(), []);
  const snapshot = useMemo(
    () => computeTrackDashboard(state, todayIso),
    [state, todayIso],
  );

  // Available distinct months in expenses for quick-jump chips
  const quickMonths = useMemo(() => {
    const map = new Map<string, string>();
    for (const exp of state.expenses) {
      const ym = exp.date.slice(0, 7);
      if (!map.has(ym)) {
        map.set(ym, exp.date);
      }
    }
    const entries = Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
    return entries.slice(0, 4);
  }, [state.expenses]);

  useIsomorphicLayoutEffect(() => {
    if (!hasSwitchedTabRef.current) return;
    hasSwitchedTabRef.current = false;
    return animateLiquidModeSwap(tabPanelRef.current, {
      prevHeight: tabPrevHeightRef.current,
      direction: tabDirectionRef.current,
      stageSelector: ".track-tab-stage",
      duration: 0.38,
    });
  }, [activeTab]);

  const handleSwitchTab = (
    tab: TrackTabKey,
    options?: { category?: string; claimFilter?: "Yes" },
  ) => {
    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);
    if (options?.category) {
      setExpenseCategoryFilter(options.category);
    } else if (tab !== "expenses") {
      setExpenseCategoryFilter("all");
    }
    if (options?.claimFilter) {
      setExpenseClaimFilter(options.claimFilter);
    } else if (tab !== "expenses") {
      setExpenseClaimFilter("all");
    }
    if (tab !== activeTab) {
      const prevIdx = TRACK_TABS.findIndex((t) => t.key === activeTab);
      const nextIdx = TRACK_TABS.findIndex((t) => t.key === tab);
      tabPrevHeightRef.current = tabPanelRef.current?.offsetHeight ?? null;
      tabDirectionRef.current = nextIdx >= prevIdx ? 1 : -1;
      hasSwitchedTabRef.current = true;
      setActiveTab(tab);
    }
  };

  const handleShiftMonth = (delta: number) => {
    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);
    updateState((prev) => ({
      ...prev,
      viewAnchorDate: shiftMonthIso(prev.viewAnchorDate, delta),
    }));
  };

  const handleJumpToAnchor = (anchorIso: string) => {
    if (!parseIsoDate(anchorIso)) return;
    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);
    updateState((prev) => ({
      ...prev,
      viewAnchorDate: anchorIso,
    }));
    setMonthPopoverOpen(false);
  };

  // Expense actions
  const openAddExpense = (dateOverride?: string) => {
    const fallbackDate = snapshot.isCurrentMonth
      ? todayIso
      : snapshot.monthStartIso;
    setEditingExpense(null);
    setExpenseDefaultDate(dateOverride ?? fallbackDate);
    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);
    setExpenseModalOpen(true);
  };

  const syncLedgerInBackground = (expensesToSync: TrackExpense[]) => {
    if (!getTrackDriveStatus().connected) return;
    void syncExpensesLedgerToTrackDrive(expensesToSync).catch((err) => {
      console.warn("Track Drive ledger sync failed:", err);
    });
  };

  const handleSaveExpense = (
    payload: Omit<TrackExpense, "id" | "createdAt">,
    existingId?: string,
  ) => {
    if (existingId) {
      let updatedExpenses: TrackExpense[] = [];
      updateState((prev) => {
        updatedExpenses = prev.expenses.map((e) =>
          e.id === existingId ? { ...e, ...payload } : e,
        );
        return {
          ...prev,
          expenses: updatedExpenses,
        };
      });
      syncLedgerInBackground(updatedExpenses);
      toast.success("Expense updated");
    } else {
      const created: TrackExpense = {
        ...payload,
        id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      let nextExpenses: TrackExpense[] = [];
      updateState((prev) => {
        nextExpenses = [created, ...prev.expenses];
        return {
          ...prev,
          viewAnchorDate: payload.date,
          expenses: nextExpenses,
        };
      });
      syncLedgerInBackground(nextExpenses);
      toast.success(
        payload.amount < 0 ? "Refund recorded" : "Expense added",
      );
    }
  };

  const handleSaveAutoBatch = async (items: AutoBatchExpenseItem[]) => {
    if (items.length === 0) return;

    const driveConnected = getTrackDriveStatus().connected;
    const uploadedCache = new WeakMap<File, { driveFileId: string; webViewLink?: string; fileName: string }>();
    let uploadedReceiptsCount = 0;

    if (driveConnected) {
      for (const item of items) {
        if (!item.file || uploadedCache.has(item.file)) continue;
        try {
          const res = await uploadReceiptFileToTrackDrive({
            file: item.file,
            dateIso: item.expense.date,
            category: item.expense.category,
            description: item.expense.description,
          });
          if (res) {
            uploadedCache.set(item.file, res);
            uploadedReceiptsCount++;
          }
        } catch (err) {
          console.warn("Receipt upload to Google Drive failed:", err);
        }
      }
    }

    const baseTime = Date.now();
    const createdItems: TrackExpense[] = items.map((item, idx) => {
      const driveMeta = item.file ? uploadedCache.get(item.file) : undefined;
      return {
        ...item.expense,
        id: `exp-${baseTime}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: baseTime + items.length - idx,
        ...(driveMeta
          ? {
              receiptFileName: driveMeta.fileName,
              driveFileId: driveMeta.driveFileId,
              ...(driveMeta.webViewLink ? { driveWebViewLink: driveMeta.webViewLink } : {}),
            }
          : {}),
      };
    });

    const latestDate = createdItems[0]?.date || state.viewAnchorDate;
    let nextExpenses: TrackExpense[] = [];
    updateState((prev) => {
      nextExpenses = [...createdItems, ...prev.expenses];
      return {
        ...prev,
        viewAnchorDate: latestDate,
        expenses: nextExpenses,
      };
    });

    let ledgerSynced = false;
    if (driveConnected) {
      try {
        const ledgerRes = await syncExpensesLedgerToTrackDrive(nextExpenses);
        ledgerSynced = Boolean(ledgerRes);
      } catch (err) {
        console.warn("Ledger CSV sync to Google Drive failed:", err);
      }
    }

    if (driveConnected && (uploadedReceiptsCount > 0 || ledgerSynced)) {
      toast.success(
        `Logged ${createdItems.length} expense${createdItems.length === 1 ? "" : "s"} · Uploaded to Google Drive`,
      );
    } else {
      toast.success(
        `Logged ${createdItems.length} expense${createdItems.length === 1 ? "" : "s"}`,
      );
    }
  };

  const handleDuplicateExpense = (exp: TrackExpense) => {
    const copy: TrackExpense = {
      ...exp,
      id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: snapshot.isCurrentMonth ? todayIso : exp.date,
      createdAt: Date.now(),
    };
    const nextExpenses = [copy, ...stateRef.current.expenses];
    updateState((prev) => ({
      ...prev,
      expenses: [copy, ...prev.expenses],
    }));
    syncLedgerInBackground(nextExpenses);
    toast.success("Entry duplicated");
  };

  const handleQuickClaimStatusChange = (expenseId: string, nextStatus: ClaimStatus) => {
    const nextExpenses = stateRef.current.expenses.map((e) =>
      e.id === expenseId ? { ...e, claimStatus: nextStatus } : e,
    );
    updateState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) =>
        e.id === expenseId ? { ...e, claimStatus: nextStatus } : e,
      ),
    }));
    syncLedgerInBackground(nextExpenses);
    toast.success(`Claim status: ${nextStatus || "Not set"}`);
  };

  const handleConfirmDeleteExpense = () => {
    if (!pendingDeleteExpense) return;
    const target = pendingDeleteExpense;
    setPendingDeleteExpense(null);
    const nextExpenses = stateRef.current.expenses.filter((e) => e.id !== target.id);
    updateState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== target.id),
    }));
    syncLedgerInBackground(nextExpenses);
    toast.success("Expense removed");
  };

  // Investment actions
  const openAddInvestment = () => {
    setEditingInvestment(null);
    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);
    setInvestmentModalOpen(true);
  };

  const handleSaveInvestment = (
    payload: Omit<TrackInvestment, "id" | "createdAt">,
    existingId?: string,
  ) => {
    if (existingId) {
      updateState((prev) => ({
        ...prev,
        investments: prev.investments.map((inv) =>
          inv.id === existingId ? { ...inv, ...payload } : inv,
        ),
      }));
      toast.success("Investment updated");
    } else {
      const created: TrackInvestment = {
        ...payload,
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
      };
      updateState((prev) => ({
        ...prev,
        investments: [created, ...prev.investments],
      }));
      toast.success("Investment added");
    }
  };

  const handleToggleAutoPay = (investmentId: string, nextAutoPay: boolean) => {
    updateState((prev) => ({
      ...prev,
      investments: prev.investments.map((inv) =>
        inv.id === investmentId ? { ...inv, autoPay: nextAutoPay } : inv,
      ),
    }));
    toast.success(nextAutoPay ? "Auto-pay enabled" : "Auto-pay paused");
  };

  const handleConfirmDeleteInvestment = () => {
    if (!pendingDeleteInvestment) return;
    const target = pendingDeleteInvestment;
    setPendingDeleteInvestment(null);
    updateState((prev) => ({
      ...prev,
      investments: prev.investments.filter((inv) => inv.id !== target.id),
    }));
    toast.success("Investment removed");
  };

  // Profile & Settings actions
  const currency = state.settings.currencySymbol;

  return (
    <div
      data-testid="track-page-root"
      className="glass-scroll relative flex h-full w-full flex-col overflow-y-auto overflow-x-hidden px-3.5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-16 sm:px-6 sm:pt-16 md:px-8 md:pt-16 lg:px-10 lg:pl-20 lg:py-8"
    >
      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col pb-6">
        {/* UNIFIED LIQUID GLASS TRACK WORKSPACE SHELL */}
        <GlassCard
          variant="panel"
          padding="none"
          style={{ "--box-delay": "0ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col divide-y divide-glass-edge overflow-hidden border border-glass-edge"
        >
          {/* Unified Command Header & Tab Bar */}
          <div className="p-4 sm:p-6">
            {/* Upper Row: Title + Cash Flow Triad + Month Switcher & CTA */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              {/* Left: Clean Brand & Current Date */}
              <div className="min-w-0 shrink-0">
                <h1 className="text-2xl font-light tracking-[-0.03em] text-foreground sm:text-3xl">
                  Track
                </h1>
                <p
                  suppressHydrationWarning
                  className="mt-0.5 text-xs tabular-nums text-muted-foreground"
                >
                  {formatReadableDate(todayIso)}
                </p>
              </div>

              {/* Center: Integrated Cash-Flow Triad */}
              <div className="grid w-full grid-cols-3 divide-x divide-glass-edge text-center sm:text-left lg:mx-2 lg:max-w-[400px]">
              <div className="px-3 sm:px-4">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Salary
                </span>
                <strong className="mt-0.5 block text-sm font-semibold tabular-nums text-foreground">
                  {formatCurrency(snapshot.salary, currency)}
                </strong>
              </div>
              <div className="px-3 sm:px-4">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Invested
                </span>
                <strong className="mt-0.5 block text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatCurrency(snapshot.actualAutoInvested, currency)}
                </strong>
              </div>
              <div className="px-3 sm:px-4">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Savings left
                </span>
                <strong
                  data-testid="track-kpi-savings-left"
                  className={`mt-0.5 block text-sm font-semibold tabular-nums ${
                    snapshot.savingsLeft < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-foreground"
                  }`}
                >
                  {formatCurrency(snapshot.savingsLeft, currency)}
                </strong>
              </div>
            </div>

            {/* Right: Month Switcher + Primary Log Expense CTA */}
            <div className="flex w-full flex-wrap items-center justify-between gap-2.5 sm:w-auto sm:justify-start lg:self-center">
              {/* Month Switcher Pill */}
              <div className="glass inline-flex h-10 items-center gap-1 rounded-full border border-glass-edge p-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Previous month"
                  onClick={() => handleShiftMonth(-1)}
                  className="settings-trigger-btn h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </Button>

                <Popover
                  open={monthPopoverOpen}
                  onOpenChange={(next) => {
                    triggerSettingsHaptic(next);
                    playSettingsLiquidSound(next);
                    setMonthPopoverOpen(next);
                  }}
                >
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      data-testid="month-picker-trigger"
                      className="settings-trigger-btn inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium text-foreground hover:bg-glass-strong"
                    >
                      <Calendar className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <span data-testid="track-active-month">{snapshot.monthLabel}</span>
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="end" sideOffset={8} collisionPadding={12} className="w-[min(calc(100vw-2rem),18rem)] p-3.5 sm:w-72 sm:p-4">
                    <div className="space-y-3">
                      <h3 className="text-xs font-semibold text-foreground">Jump to Month or Date</h3>
                      <div>
                        <label htmlFor="track-view-date" className="mb-1 block text-[11px] font-medium text-muted-foreground">
                          Anchor Date
                        </label>
                        <Input
                          id="track-view-date"
                          type="date"
                          value={state.viewAnchorDate}
                          onChange={(e) => {
                            if (parseIsoDate(e.target.value)) {
                              handleJumpToAnchor(e.target.value);
                            }
                          }}
                          className="glass-input h-9 rounded-xl border-glass-edge text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleJumpToAnchor(todayIso)}
                          className="btn-ink cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold"
                        >
                          Today
                        </button>
                        {quickMonths.map(([ym, sampleDate]) => (
                          <button
                            key={ym}
                            type="button"
                            onClick={() => handleJumpToAnchor(sampleDate)}
                            className="glass cursor-pointer rounded-full border border-glass-edge px-3 py-1 text-[11px] font-medium text-foreground hover:bg-glass-strong"
                          >
                            {ym}
                          </button>
                        ))}
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Next month"
                  onClick={() => handleShiftMonth(1)}
                  className="settings-trigger-btn h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>

              {/* Primary Add Expense Button */}
              <Button
                type="button"
                data-testid="track-add-expense-btn"
                onClick={() => openAddExpense()}
                className="btn-ink liquid-press settings-trigger-btn h-10 gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Log Expense</span>
              </Button>
            </div>
          </div>

          {/* Integrated Bottom Navigation Dock */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-glass-edge/60 pt-3.5">
            <div
              role="tablist"
              aria-label="Track sections"
              className="inline-flex flex-wrap items-center gap-1 rounded-full border border-glass-edge bg-glass/50 p-1"
            >
              {TRACK_TABS.map(({ key, label, icon: Icon }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={key === "investments" ? "track-tab-invest" : `track-tab-${key}`}
                    onClick={() => handleSwitchTab(key)}
                    className={`liquid-press settings-trigger-btn inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-all ${
                      active
                        ? "btn-ink shadow-sm"
                        : "text-muted-foreground hover:bg-glass-strong hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center gap-3 text-[11px] tabular-nums text-muted-foreground sm:flex">
              <span>
                {snapshot.transactionCount} expense{snapshot.transactionCount === 1 ? "" : "s"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {snapshot.activeAutoPaymentsCount} auto-pay plan
                {snapshot.activeAutoPaymentsCount === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          </div>

          {/* Active Section Panel with GSAP Liquid Glass Transition */}
          <div ref={tabPanelRef}>
          <div key={activeTab} className="track-tab-stage">
            {activeTab === "overview" && (
            <TrackOverviewTab
              snapshot={snapshot}
              currencySymbol={currency}
              onNavigateTab={handleSwitchTab}
            />
          )}

          {activeTab === "expenses" && (
            <TrackExpensesTab
              allExpenses={state.expenses}
              monthExpenses={snapshot.monthExpenses}
              monthLabel={snapshot.monthLabel}
              categories={state.settings.categories}
              paymentMethods={state.settings.paymentMethods}
              currencySymbol={currency}
              categoryFilter={expenseCategoryFilter}
              onCategoryFilterChange={setExpenseCategoryFilter}
              claimFilter={expenseClaimFilter}
              onClaimFilterChange={setExpenseClaimFilter}
              onEdit={(exp) => {
                setEditingExpense(exp);
                triggerSettingsHaptic(true);
                playSettingsLiquidSound(true);
                setExpenseModalOpen(true);
              }}
              onDuplicate={handleDuplicateExpense}
              onDeleteRequest={(exp) => setPendingDeleteExpense(exp)}
              onQuickClaimStatusChange={handleQuickClaimStatusChange}
            />
          )}

          {activeTab === "investments" && (
            <TrackInvestmentsTab
              snapshot={snapshot}
              currencySymbol={currency}
              onOpenAdd={openAddInvestment}
              onEdit={(inv) => {
                setEditingInvestment(inv);
                triggerSettingsHaptic(true);
                playSettingsLiquidSound(true);
                setInvestmentModalOpen(true);
              }}
              onToggleAutoPay={handleToggleAutoPay}
              onDeleteRequest={(inv) => setPendingDeleteInvestment(inv)}
            />
          )}
          </div>
        </div>
        </GlassCard>
      </div>

      {/* Liquid Glass Modals & Confirmations */}
      <ExpenseModal
        open={expenseModalOpen}
        onOpenChange={setExpenseModalOpen}
        initialExpense={editingExpense}
        defaultDate={expenseDefaultDate}
        categories={state.settings.categories}
        paymentMethods={state.settings.paymentMethods}
        currencySymbol={currency}
        onSave={handleSaveExpense}
        onSaveAutoBatch={handleSaveAutoBatch}
      />

      <InvestmentModal
        open={investmentModalOpen}
        onOpenChange={setInvestmentModalOpen}
        initialInvestment={editingInvestment}
        defaultDate={snapshot.isCurrentMonth ? todayIso : snapshot.monthStartIso}
        viewYear={snapshot.year}
        viewMonth={snapshot.month}
        currencySymbol={currency}
        onSave={handleSaveInvestment}
      />

      <TrackConfirmDialog
        open={Boolean(pendingDeleteExpense)}
        onOpenChange={(open) => !open && setPendingDeleteExpense(null)}
        title="Delete expense entry?"
        description={
          pendingDeleteExpense
            ? `${pendingDeleteExpense.description} (${formatCurrency(
                pendingDeleteExpense.amount,
                currency,
              )})`
            : ""
        }
        confirmLabel="Delete"
        onConfirm={handleConfirmDeleteExpense}
      />

      <TrackConfirmDialog
        open={Boolean(pendingDeleteInvestment)}
        onOpenChange={(open) => !open && setPendingDeleteInvestment(null)}
        title="Delete investment?"
        description={pendingDeleteInvestment ? pendingDeleteInvestment.name : ""}
        confirmLabel="Delete"
        onConfirm={handleConfirmDeleteInvestment}
      />
    </div>
  );
}

export default TrackView;
