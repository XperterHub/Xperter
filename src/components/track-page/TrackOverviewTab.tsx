import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  FileCheck2,
  Flame,
  Info,
  Layers,
  PiggyBank,
  Plus,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  playSettingsLiquidSound,
  triggerSettingsHaptic,
} from "@/components/SettingsControl";
import {
  formatCurrency,
  formatPercent,
  formatReadableDate,
  type CategoryBudgetStatus,
  type TrackDashboardSnapshot,
} from "@/lib/track-tracker";
import { animateLiquidCollapse, animateLiquidExpand } from "./track-motion";

export type TrackTabKey =
  | "overview"
  | "expenses"
  | "daily"
  | "investments"
  | "settings";

interface TrackOverviewTabProps {
  snapshot: TrackDashboardSnapshot;
  currencySymbol: string;
  hasAnyExpensesAnywhere: boolean;
  latestExpenseMonthAnchor: string | null;
  onJumpToAnchor: (anchorIso: string) => void;
  onNavigateTab: (
    tab: TrackTabKey,
    options?: { category?: string; claimFilter?: "Yes"; openBudgets?: boolean },
  ) => void;
  onOpenAddExpense: () => void;
}

function StatusBadge({ status }: { status: CategoryBudgetStatus }) {
  switch (status) {
    case "Over budget":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
          <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Over budget</span>
        </span>
      );
    case "Warning":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/18 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Warning</span>
        </span>
      );
    case "On track":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>On track</span>
        </span>
      );
    case "No budget":
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>No budget</span>
        </span>
      );
  }
}

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  "Food & Dining": "Food",
  Groceries: "Grocery",
  Transport: "Transit",
  "Rent / Housing": "Rent",
  "Utilities & Bills": "Bills",
  Shopping: "Shop",
  Health: "Health",
  Education: "Edu",
  Entertainment: "Fun",
  Travel: "Travel",
  Subscriptions: "Subs",
  Other: "Other",
};

export function TrackOverviewTab({
  snapshot,
  currencySymbol,
  hasAnyExpensesAnywhere,
  latestExpenseMonthAnchor,
  onJumpToAnchor,
  onNavigateTab,
  onOpenAddExpense,
}: TrackOverviewTabProps) {
  const [chartMounted, setChartMounted] = useState(false);
  const [chartWidth, setChartWidth] = useState(0);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const [categoryViewMode, setCategoryViewMode] = useState<string>("active");
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [renderCategoryPanel, setRenderCategoryPanel] = useState(false);
  const categoryPanelRef = useRef<HTMLDivElement>(null);
  const shouldAnimateCategoryExpandRef = useRef(false);

  useEffect(() => {
    setChartMounted(true);
    const el = chartContainerRef.current;
    if (!el) return;
    const syncWidth = () => {
      if (el.clientWidth > 0) {
        setChartWidth(el.clientWidth);
      }
    };
    syncWidth();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(syncWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [snapshot.monthStartIso]);

  const activeCategoryBreakdown = snapshot.categoryBreakdown.filter(
    (c) => c.spent !== 0 || c.monthlyBudget > 0,
  );
  const activeCategoryChartData = activeCategoryBreakdown.map((c) => ({
    name:
      SHORT_CATEGORY_LABELS[c.name] ??
      (c.name.length > 8 ? `${c.name.slice(0, 7)}…` : c.name),
    fullName: c.name,
    spent: Math.max(0, c.spent),
    budget: c.monthlyBudget,
    status: c.status,
  }));

  useEffect(() => {
    if (!renderCategoryPanel || !categoryDropdownOpen || !shouldAnimateCategoryExpandRef.current) {
      return;
    }
    shouldAnimateCategoryExpandRef.current = false;
    return animateLiquidExpand(categoryPanelRef.current, {
      itemSelector: ".cat-dropdown-item",
      duration: 0.4,
      stagger: 0.025,
    });
  }, [renderCategoryPanel, categoryDropdownOpen, categoryViewMode]);

  const toggleCategoryDropdown = () => {
    const next = !categoryDropdownOpen;
    triggerSettingsHaptic(next);
    playSettingsLiquidSound(next);
    if (next) {
      shouldAnimateCategoryExpandRef.current = true;
      setCategoryDropdownOpen(true);
      setRenderCategoryPanel(true);
    } else {
      shouldAnimateCategoryExpandRef.current = false;
      setCategoryDropdownOpen(false);
      animateLiquidCollapse(
        categoryPanelRef.current,
        () => setRenderCategoryPanel(false),
        0.24,
      );
    }
  };

  const handleSelectCategoryView = (nextValue: string) => {
    setCategoryViewMode(nextValue);
    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);
    shouldAnimateCategoryExpandRef.current = true;
    setCategoryDropdownOpen(true);
    setRenderCategoryPanel(true);
  };

  const hasBudgetPlan = snapshot.totalMonthlyBudget > 0;
  const remainingThisMonth = hasBudgetPlan ? snapshot.budgetRemaining : snapshot.savingsLeft;
  const displayedCategoryRows =
    categoryViewMode === "active"
      ? activeCategoryBreakdown
      : categoryViewMode === "all"
        ? snapshot.categoryBreakdown
        : snapshot.categoryBreakdown.filter((c) => c.name === categoryViewMode);
  const selectedSingleCategory =
    categoryViewMode !== "active" && categoryViewMode !== "all"
      ? (displayedCategoryRows[0] ?? null)
      : null;

  const hasAnyBudgets = activeCategoryChartData.some((d) => d.budget > 0);

  const salaryTotal = Math.max(1, snapshot.salary);
  const investedPctOfSalary = Math.min(
    100,
    Math.max(0, (snapshot.actualAutoInvested / salaryTotal) * 100),
  );
  const spentPctOfSalary = Math.min(
    100 - investedPctOfSalary,
    Math.max(0, (snapshot.monthSpent / salaryTotal) * 100),
  );
  const savingsPctOfSalary = Math.max(0, 100 - investedPctOfSalary - spentPctOfSalary);

  return (
    <div className="space-y-5">
      {/* Empty Month Helper Banner */}
      {snapshot.transactionCount === 0 && (
        <GlassCard
          variant="panel"
          padding="sm"
          className="frost-panel box-lens-open flex flex-col items-start justify-between gap-3 border border-glass-edge sm:flex-row sm:items-center"
        >
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              No expenses recorded in {snapshot.monthLabel}
            </p>
            <p className="text-xs text-muted-foreground">
              {hasAnyExpensesAnywhere && latestExpenseMonthAnchor
                ? "Switch to your latest active month or log a new expense here."
                : "Start logging daily expenses or import your Excel CSV ledger."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasAnyExpensesAnywhere && latestExpenseMonthAnchor && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onJumpToAnchor(latestExpenseMonthAnchor)}
                className="glass settings-trigger-btn h-9 rounded-full border border-glass-edge px-3.5 text-xs font-medium"
              >
                Jump to {latestExpenseMonthAnchor.slice(0, 7)}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={onOpenAddExpense}
              className="btn-ink settings-trigger-btn h-9 gap-1.5 rounded-full px-4 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Expense</span>
            </Button>
          </div>
        </GlassCard>
      )}

      {/* Primary KPI Grid (2 Balanced Liquid Glass Cards) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Card 1: Spent this month */}
        <GlassCard
          variant="panel"
          padding="sm"
          style={{ "--box-delay": "0ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col justify-between gap-3 border border-glass-edge"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Spent this month</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-2xl border border-glass-edge bg-glass/70 text-foreground">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p
              data-testid="track-kpi-month-spent"
              className="text-2xl font-light tracking-[-0.03em] tabular-nums text-foreground sm:text-3xl"
            >
              {formatCurrency(snapshot.monthSpent, currencySymbol)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {snapshot.transactionCount} transaction{snapshot.transactionCount === 1 ? "" : "s"}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-glass-edge pt-2.5 text-[11px]">
            <div>
              <span suppressHydrationWarning className="block text-muted-foreground">
                Today ({snapshot.todayIso.slice(5)})
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatCurrency(snapshot.todaySpent, currencySymbol)}
              </span>
            </div>
            <div>
              <span
                className="block text-muted-foreground"
                title={`${snapshot.weekStartIso} to ${snapshot.weekEndIso}`}
              >
                {snapshot.isCurrentMonth ? "This week (Mon–Sun)" : "Current week (Mon–Sun)"}
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatCurrency(snapshot.weekSpent, currencySymbol)}
              </span>
            </div>
          </div>
        </GlassCard>

        {/* Card 2: Remaining this month */}
        <GlassCard
          variant="panel"
          padding="sm"
          style={{ "--box-delay": "60ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col justify-between gap-3 border border-glass-edge"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Remaining this month</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-2xl border border-glass-edge bg-glass/70 text-foreground">
              <PiggyBank className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p
              data-testid="kpi-remaining-month"
              className={`text-2xl font-light tracking-[-0.03em] tabular-nums sm:text-3xl ${
                remainingThisMonth < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {formatCurrency(remainingThisMonth, currencySymbol)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {hasBudgetPlan
                ? `Of ${formatCurrency(snapshot.totalMonthlyBudget, currencySymbol)} budget · ${formatPercent(snapshot.budgetUsedRatio ?? 0)} used`
                : `Left from ${formatCurrency(snapshot.availableAfterInvestments, currencySymbol)} after investments`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-glass-edge pt-2.5 text-[11px]">
            <div>
              <span className="block text-muted-foreground">Monthly salary</span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatCurrency(snapshot.salary, currencySymbol)}
              </span>
            </div>
            <div>
              <span className="block text-muted-foreground">
                {hasBudgetPlan ? "Savings left" : "Auto-invested"}
              </span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatCurrency(
                  hasBudgetPlan ? snapshot.savingsLeft : snapshot.actualAutoInvested,
                  currencySymbol,
                )}
              </span>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Charts & Payment Methods Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Category Spend Visual */}
        <GlassCard
          variant="panel"
          padding="md"
          style={{ "--box-delay": "180ms" } as CSSProperties}
          className="frost-panel box-lens-open border border-glass-edge lg:col-span-7"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-medium text-foreground">Spending by Category</h2>
              <p className="text-xs text-muted-foreground">
                {snapshot.monthStartIso} to {snapshot.monthEndIso}
              </p>
            </div>
            <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
              {activeCategoryChartData.length} active
            </span>
          </div>

          {activeCategoryChartData.length === 0 ? (
            <div className="flex h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-glass-edge text-center text-xs text-muted-foreground">
              <p>No active category spending in {snapshot.monthLabel}.</p>
            </div>
          ) : (
            <div ref={chartContainerRef} className="h-[220px] w-full">
              {chartMounted &&
                (() => {
                  const chartElement = (
                    <BarChart
                      width={chartWidth > 0 ? chartWidth : 520}
                      height={220}
                      data={activeCategoryChartData}
                      margin={{ top: 8, right: 10, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.1} vertical={false} />
                      <XAxis
                        dataKey="name"
                        interval={0}
                        tick={{ fontSize: 10, fill: "currentColor", opacity: 0.78 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "currentColor", opacity: 0.72 }}
                        axisLine={false}
                        tickLine={false}
                        width={52}
                        tickFormatter={(v) => `${currencySymbol}${v}`}
                      />
                      <Tooltip
                        cursor={{ fill: "currentColor", fillOpacity: 0.06 }}
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const item = payload[0]?.payload as {
                            fullName: string;
                            spent: number;
                            budget: number;
                            status: string;
                          };
                          return (
                            <div className="glass rounded-2xl border border-glass-edge px-3 py-2 text-xs text-foreground shadow-xl">
                              <p className="font-semibold">{item.fullName}</p>
                              <p className="mt-1 tabular-nums">
                                Spent: <span className="font-semibold">{formatCurrency(item.spent, currencySymbol)}</span>
                              </p>
                              {item.budget > 0 && (
                                <p className="tabular-nums text-muted-foreground">
                                  Budget: {formatCurrency(item.budget, currencySymbol)}
                                </p>
                              )}
                              <p className="mt-0.5 text-[10px] text-muted-foreground">{item.status}</p>
                            </div>
                          );
                        }}
                      />
                      {hasAnyBudgets && (
                        <Bar
                          dataKey="budget"
                          fill="currentColor"
                          fillOpacity={0.14}
                          radius={[8, 8, 3, 3]}
                          maxBarSize={24}
                          isAnimationActive={false}
                        />
                      )}
                      <Bar
                        dataKey="spent"
                        radius={[10, 10, 4, 4]}
                        maxBarSize={hasAnyBudgets ? 26 : 44}
                        isAnimationActive={false}
                      >
                        {activeCategoryChartData.map((entry) => (
                          <Cell
                            key={entry.fullName}
                            fill={
                              entry.status === "Over budget"
                                ? "var(--color-destructive)"
                                : entry.status === "Warning"
                                  ? "var(--color-chart-4)"
                                  : "var(--color-chart-2)"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  );

                  return chartWidth > 0 ? (
                    chartElement
                  ) : (
                    <ResponsiveContainer
                      width="100%"
                      height={220}
                      initialDimension={{ width: 520, height: 220 }}
                    >
                      {chartElement}
                    </ResponsiveContainer>
                  );
                })()}
            </div>
          )}
        </GlassCard>

        {/* Payment Method Breakdown */}
        <GlassCard
          variant="panel"
          padding="md"
          style={{ "--box-delay": "220ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col justify-between border border-glass-edge lg:col-span-5"
        >
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <h2 className="text-base font-medium text-foreground">Payment Methods</h2>
              </div>
              <span className="text-xs font-medium tabular-nums text-muted-foreground">
                Total {formatCurrency(snapshot.monthSpent, currencySymbol)}
              </span>
            </div>

            <div className="space-y-2.5">
              {snapshot.paymentMethodBreakdown.map((pm) => {
                const widthPct = Math.min(100, Math.max(0, pm.shareOfMonth * 100));
                return (
                  <div key={pm.method} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{pm.method}</span>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="text-muted-foreground">
                          {snapshot.monthSpent !== 0 ? formatPercent(pm.shareOfMonth, 0) : "0%"}
                        </span>
                        <span className="min-w-[4.5rem] text-right font-semibold text-foreground">
                          {formatCurrency(pm.spent, currencySymbol)}
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-4 border-t border-glass-edge pt-2.5 text-[11px] text-muted-foreground">
            Share calculated against net spending in {snapshot.monthLabel}.
          </p>
        </GlassCard>
      </div>

      {/* Category Budgets & Spend — Liquid Glass Dropdown Viewing Style */}
      <GlassCard
        variant="panel"
        padding="md"
        style={{ "--box-delay": "240ms" } as CSSProperties}
        className="frost-panel box-lens-open border border-glass-edge"
      >
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border border-glass-edge bg-glass/70 text-foreground">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-medium text-foreground">
                Category Budgets &amp; Spend
              </h2>
              <p className="text-xs text-muted-foreground">
                {activeCategoryBreakdown.length} active of {snapshot.categoryBreakdown.length} categories · Choose a view or inspect in Ledger
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={categoryViewMode} onValueChange={handleSelectCategoryView}>
              <SelectTrigger
                data-testid="category-budgets-select"
                aria-label="Select category view"
                className="glass-input h-8 w-48 rounded-full border-glass-edge px-3 text-xs"
              >
                <SelectValue placeholder="Choose category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active" className="rounded-xl text-xs">
                  Active Categories ({activeCategoryBreakdown.length})
                </SelectItem>
                <SelectItem value="all" className="rounded-xl text-xs">
                  All Categories ({snapshot.categoryBreakdown.length})
                </SelectItem>
                {snapshot.categoryBreakdown.map((cat) => (
                  <SelectItem key={cat.id} value={cat.name} className="rounded-xl text-xs">
                    {cat.name}
                    {cat.spent !== 0
                      ? ` · ${formatCurrency(cat.spent, currencySymbol)}`
                      : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="category-budgets-dropdown-toggle"
              aria-expanded={categoryDropdownOpen}
              onClick={toggleCategoryDropdown}
              className="glass settings-trigger-btn h-8 gap-1.5 rounded-full border border-glass-edge px-3 text-xs font-medium"
            >
              <span>{categoryDropdownOpen ? "Hide" : "Expand"}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-300 ${
                  categoryDropdownOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onNavigateTab("settings", { openBudgets: true })}
              className="glass settings-trigger-btn h-8 rounded-full border border-glass-edge px-3 text-xs"
            >
              Adjust Budgets
            </Button>
          </div>
        </div>

        {/* Always-Visible Compact Total Strip */}
        <div className="mt-3 grid grid-cols-1 gap-2 rounded-2xl border border-glass-edge bg-glass/45 px-3.5 py-2.5 text-xs sm:grid-cols-3">
          <div className="flex items-center justify-between sm:block">
            <span className="text-[11px] text-muted-foreground">Total Budget</span>
            <p className="font-semibold tabular-nums text-foreground">
              {formatCurrency(snapshot.totalMonthlyBudget, currencySymbol)}
            </p>
          </div>
          <div className="flex items-center justify-between sm:block">
            <span className="text-[11px] text-muted-foreground">Category Spend</span>
            <p className="font-semibold tabular-nums text-foreground">
              {formatCurrency(snapshot.monthSpent, currencySymbol)}
            </p>
          </div>
          <div className="flex items-center justify-between sm:block">
            <span className="text-[11px] text-muted-foreground">Remaining</span>
            <p
              className={`font-semibold tabular-nums ${
                remainingThisMonth < 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {formatCurrency(remainingThisMonth, currencySymbol)}
            </p>
          </div>
        </div>

        {/* Dropdown Expanded Content (Animated with GSAP) */}
        {renderCategoryPanel && (
          <div
            ref={categoryPanelRef}
            data-testid="category-budgets-dropdown-panel"
            className="mt-3 border-t border-glass-edge pt-3"
          >
            {selectedSingleCategory ? (
              <div className="cat-dropdown-item glass flex flex-col justify-between gap-3 rounded-2xl border border-glass-edge p-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      {selectedSingleCategory.name}
                    </h3>
                    <StatusBadge status={selectedSingleCategory.status} />
                  </div>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {selectedSingleCategory.transactionCount} transaction
                    {selectedSingleCategory.transactionCount === 1 ? "" : "s"} · Budget:{" "}
                    {formatCurrency(selectedSingleCategory.monthlyBudget, currencySymbol)} · Spent:{" "}
                    <strong className="text-foreground">
                      {formatCurrency(selectedSingleCategory.spent, currencySymbol)}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-left sm:text-right">
                    <span className="block text-[10px] text-muted-foreground">Remaining</span>
                    <span
                      className={`text-sm font-semibold tabular-nums ${
                        selectedSingleCategory.remaining < 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-foreground"
                      }`}
                    >
                      {formatCurrency(selectedSingleCategory.remaining, currencySymbol)}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      onNavigateTab("expenses", { category: selectedSingleCategory.name })
                    }
                    className="btn-ink settings-trigger-btn h-8 gap-1 rounded-full px-3.5 text-xs font-semibold"
                  >
                    <span>Inspect Ledger</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : displayedCategoryRows.length === 0 ? (
              <div className="cat-dropdown-item flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-glass-edge py-6 text-center text-xs text-muted-foreground">
                <p>No active category spend or budgets in {snapshot.monthLabel}.</p>
                <button
                  type="button"
                  onClick={() => handleSelectCategoryView("all")}
                  className="cursor-pointer font-medium text-foreground underline-offset-4 hover:underline"
                >
                  View all {snapshot.categoryBreakdown.length} categories
                </button>
              </div>
            ) : (
              <div className="glass-scroll overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-glass-edge text-[11px] font-medium text-muted-foreground">
                      <th className="py-2 pr-3">Category</th>
                      <th className="px-3 py-2 text-right">Monthly Budget</th>
                      <th className="px-3 py-2 text-right">Spent</th>
                      <th className="px-3 py-2 text-right">Remaining</th>
                      <th className="px-3 py-2 text-right">% Used</th>
                      <th className="py-2 pl-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-glass-edge/60">
                    {displayedCategoryRows.map((cat) => (
                      <tr
                        key={cat.id}
                        onClick={() => onNavigateTab("expenses", { category: cat.name })}
                        className="cat-dropdown-item cursor-pointer transition-colors hover:bg-glass/60"
                      >
                        <td className="py-2.5 pr-3 font-medium text-foreground">
                          <span>{cat.name}</span>
                          {cat.transactionCount > 0 && (
                            <span className="ml-1.5 text-[10px] text-muted-foreground">
                              ({cat.transactionCount})
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                          {formatCurrency(cat.monthlyBudget, currencySymbol)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-foreground">
                          {formatCurrency(cat.spent, currencySymbol)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right tabular-nums ${
                            cat.remaining < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-foreground"
                          }`}
                        >
                          {formatCurrency(cat.remaining, currencySymbol)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                          {cat.usedRatio !== null ? formatPercent(cat.usedRatio) : "—"}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <StatusBadge status={cat.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </GlassCard>

      {/* Bottom Row: Monthly Cash Flow + Company Claims */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Monthly Cash Flow */}
        <GlassCard
          variant="panel"
          padding="md"
          style={{ "--box-delay": "270ms" } as CSSProperties}
          className="frost-panel box-lens-open border border-glass-edge lg:col-span-7"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-medium text-foreground">Monthly Cash Flow</h2>
              <p className="text-xs text-muted-foreground">
                Auto-pay investments deduct from take-home salary automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("investments")}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-foreground/85 hover:text-foreground"
            >
              <span>Investments</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Salary Split Bar */}
          {snapshot.salary > 0 && (
            <div className="mb-4 space-y-1.5">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-foreground/10">
                <div
                  title={`Invested: ${formatCurrency(snapshot.actualAutoInvested, currencySymbol)}`}
                  className="h-full bg-cyan-500 transition-all duration-500"
                  style={{ width: `${investedPctOfSalary}%` }}
                />
                <div
                  title={`Expenses: ${formatCurrency(snapshot.monthSpent, currencySymbol)}`}
                  className="h-full bg-amber-500 transition-all duration-500"
                  style={{ width: `${spentPctOfSalary}%` }}
                />
                <div
                  title={`Savings left: ${formatCurrency(snapshot.savingsLeft, currencySymbol)}`}
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${savingsPctOfSalary}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-cyan-500" aria-hidden="true" />
                  Invested ({formatPercent(snapshot.actualAutoInvested / salaryTotal, 0)})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                  Expenses ({formatPercent(snapshot.monthSpent / salaryTotal, 0)})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                  Savings left ({formatPercent(snapshot.actualSavingsRate, 1)})
                </span>
              </div>
            </div>
          )}

          <div className="glass-scroll overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-xs">
              <thead>
                <tr className="border-b border-glass-edge text-[11px] font-medium text-muted-foreground">
                  <th className="py-2 pr-3">Line Item</th>
                  <th className="px-3 py-2 text-right">Planned</th>
                  <th className="px-3 py-2 text-right">Actual</th>
                  <th className="py-2 pl-3 text-right">Difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-glass-edge/60">
                {snapshot.cashFlowRows.map((row) => (
                  <tr
                    key={row.key}
                    className={row.key === "savings-left" ? "font-semibold" : ""}
                  >
                    <td className="py-2.5 pr-3 text-foreground">{row.label}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                      {row.isPercent
                        ? formatPercent(row.planned)
                        : formatCurrency(row.planned, currencySymbol)}
                    </td>
                    <td
                      data-testid={`cashflow-actual-${row.key}`}
                      className="px-3 py-2.5 text-right font-medium tabular-nums text-foreground"
                    >
                      {row.isPercent
                        ? formatPercent(row.actual)
                        : formatCurrency(row.actual, currencySymbol)}
                    </td>
                    <td
                      className={`py-2.5 pl-3 text-right tabular-nums ${
                        row.difference === 0
                          ? "text-muted-foreground"
                          : row.key === "expenses"
                            ? row.difference > 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-emerald-700 dark:text-emerald-300"
                            : row.difference < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {row.isPercent
                        ? `${row.difference > 0 ? "+" : ""}${formatPercent(row.difference)}`
                        : formatCurrency(row.difference, currencySymbol, { showSign: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Savings left = salary - auto-investments - expenses. Reference date: {formatReadableDate(snapshot.todayIso)}.
          </p>
        </GlassCard>

        {/* Company Claims */}
        <GlassCard
          variant="panel"
          padding="md"
          style={{ "--box-delay": "300ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col justify-between border border-glass-edge lg:col-span-5"
        >
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <h2 className="text-base font-medium text-foreground">Company Claims</h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onNavigateTab("expenses", { claimFilter: "Yes" })}
                className="glass settings-trigger-btn h-7 rounded-full border border-glass-edge px-2.5 text-[11px]"
              >
                Review Claims
              </Button>
            </div>

            <div className="divide-y divide-glass-edge/60 text-xs">
              <div className="flex items-center justify-between py-2">
                <span className="text-foreground">Marked as claim (Yes)</span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(snapshot.claims.markedAmount, currencySymbol)}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({snapshot.claims.markedCount})
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-amber-800 dark:text-amber-300">Applied (waiting)</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(snapshot.claims.appliedAmount, currencySymbol)}{" "}
                  <span className="text-muted-foreground">({snapshot.claims.appliedCount})</span>
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-emerald-700 dark:text-emerald-300">Approved</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(snapshot.claims.approvedAmount, currencySymbol)}{" "}
                  <span className="text-muted-foreground">({snapshot.claims.approvedCount})</span>
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-rose-700 dark:text-rose-300">Rejected</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(snapshot.claims.rejectedAmount, currencySymbol)}{" "}
                  <span className="text-muted-foreground">({snapshot.claims.rejectedCount})</span>
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-muted-foreground">Yes, status not set</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(snapshot.claims.unsetAmount, currencySymbol)}{" "}
                  <span className="text-muted-foreground">({snapshot.claims.unsetCount})</span>
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-glass-edge bg-glass/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Net after approved claims
              </span>
              <span
                data-testid="claims-net-after-approved"
                className="text-base font-semibold tabular-nums text-foreground"
              >
                {formatCurrency(snapshot.claims.netAfterApprovedClaims, currencySymbol)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Spent this month minus approved claims in {snapshot.monthLabel}.
            </p>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
