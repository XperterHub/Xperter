import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Activity,
  BarChart3,
  CreditCard,
  FileCheck2,
  PiggyBank,
  Wallet,
} from "lucide-react";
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
  type TrackDashboardSnapshot,
} from "@/lib/track-tracker";
import { animateLiquidModeSwap } from "./track-motion";

const DailySpendChart = lazy(() =>
  import("./TrackCharts").then((m) => ({ default: m.DailySpendChart })),
);
const CategorySpendChart = lazy(() =>
  import("./TrackCharts").then((m) => ({ default: m.CategorySpendChart })),
);
const PaymentMethodsChart = lazy(() =>
  import("./TrackCharts").then((m) => ({ default: m.PaymentMethodsChart })),
);

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type TrackTabKey = "overview" | "expenses" | "investments";
export type OverviewGraphKey = "daily" | "category" | "payment";

const GRAPH_VIEW_OPTIONS: Array<{
  key: OverviewGraphKey;
  label: string;
  icon: typeof Activity;
}> = [
  { key: "daily", label: "Daily Spend & Remaining Balance", icon: Activity },
  { key: "category", label: "Spending by Category", icon: BarChart3 },
  { key: "payment", label: "Payment Methods", icon: CreditCard },
];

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

interface TrackOverviewTabProps {
  snapshot: TrackDashboardSnapshot;
  currencySymbol: string;
  onNavigateTab: (
    tab: TrackTabKey,
    options?: { category?: string; claimFilter?: "Yes" },
  ) => void;
}

export function TrackOverviewTab({
  snapshot,
  currencySymbol,
  onNavigateTab,
}: TrackOverviewTabProps) {
  const [graphView, setGraphView] = useState<OverviewGraphKey>("daily");
  const graphPanelRef = useRef<HTMLDivElement>(null);
  const graphPrevHeightRef = useRef<number | null>(null);
  const graphDirectionRef = useRef<number>(1);
  const hasSwitchedGraphRef = useRef(false);

  const activeCategoryBreakdown = useMemo(
    () =>
      snapshot.categoryBreakdown
        .filter((c) => c.spent !== 0)
        .sort((a, b) => b.spent - a.spent),
    [snapshot.categoryBreakdown],
  );

  const activeCategoryChartData = useMemo(() => {
    const absSum = activeCategoryBreakdown.reduce((s, c) => s + Math.max(0, c.spent), 0);
    return activeCategoryBreakdown.map((c) => ({
      name:
        SHORT_CATEGORY_LABELS[c.name] ??
        (c.name.length > 9 ? `${c.name.slice(0, 8)}…` : c.name),
      fullName: c.name,
      spent: Math.max(0, c.spent),
      transactionCount: c.transactionCount,
      share: absSum > 0 ? Math.max(0, c.spent) / absSum : 0,
    }));
  }, [activeCategoryBreakdown]);

  const dailyChartData = useMemo(
    () =>
      snapshot.dailyRows.map((r) => ({
        day: String(r.dayNumber),
        date: r.date,
        spent: Math.max(0, r.spent),
        balanceLeft: r.balanceLeft,
        invested: r.invested,
      })),
    [snapshot.dailyRows],
  );

  const paymentChartData = useMemo(
    () =>
      snapshot.paymentMethodBreakdown.map((pm) => ({
        method: pm.method,
        spent: Math.max(0, pm.spent),
        share: pm.shareOfMonth,
        transactionCount: pm.transactionCount,
      })),
    [snapshot.paymentMethodBreakdown],
  );

  const endingBalance =
    snapshot.dailyRows[snapshot.dailyRows.length - 1]?.balanceLeft ?? snapshot.savingsLeft;
  const remainingThisMonth = snapshot.savingsLeft;

  const salaryTotal = Math.max(1, snapshot.salary);
  const investedPct = Math.min(
    100,
    Math.max(0, (snapshot.actualAutoInvested / salaryTotal) * 100),
  );
  const spentPct = Math.min(
    100 - investedPct,
    Math.max(0, (snapshot.monthSpent / salaryTotal) * 100),
  );
  const remainingPct = Math.max(0, 100 - investedPct - spentPct);

  const topPaymentMethod = useMemo(
    () =>
      [...snapshot.paymentMethodBreakdown].sort((a, b) => b.spent - a.spent)[0] ?? null,
    [snapshot.paymentMethodBreakdown],
  );
  const activePaymentMethodsCount = useMemo(
    () => snapshot.paymentMethodBreakdown.filter((pm) => pm.spent !== 0).length,
    [snapshot.paymentMethodBreakdown],
  );

  useIsomorphicLayoutEffect(() => {
    if (!hasSwitchedGraphRef.current) return;
    hasSwitchedGraphRef.current = false;
    return animateLiquidModeSwap(graphPanelRef.current, {
      prevHeight: graphPrevHeightRef.current,
      direction: graphDirectionRef.current,
      stageSelector: ".graph-viewer-stage",
      duration: 0.4,
    });
  }, [graphView]);

  const handleSelectGraphView = (nextKey: string) => {
    const next = nextKey as OverviewGraphKey;
    if (next === graphView) return;
    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);
    const prevIdx = GRAPH_VIEW_OPTIONS.findIndex((o) => o.key === graphView);
    const nextIdx = GRAPH_VIEW_OPTIONS.findIndex((o) => o.key === next);
    graphPrevHeightRef.current = graphPanelRef.current?.offsetHeight ?? null;
    graphDirectionRef.current = nextIdx >= prevIdx ? 1 : -1;
    hasSwitchedGraphRef.current = true;
    setGraphView(next);
  };

  const activeGraphMeta =
    GRAPH_VIEW_OPTIONS.find((o) => o.key === graphView) ?? GRAPH_VIEW_OPTIONS[0]!;
  const ActiveGraphIcon = activeGraphMeta.icon;

  return (
    <div className="space-y-4">
      {/* Tier 1: Unified Executive Pulse + Company Claims Rail */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        {/* Left: Unified Spent & Remaining Financial Pulse Surface */}
        <GlassCard
          variant="panel"
          padding="none"
          style={{ "--box-delay": "0ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col justify-between border border-glass-edge p-4 sm:p-6 md:col-span-7 lg:col-span-8"
        >
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-glass-edge">
            {/* Metric 1: Spent this month */}
            <div className="flex flex-col justify-between gap-4 sm:pr-6">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Spent this month
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-2xl border border-glass-edge bg-glass/70 text-foreground">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div>
                <p
                  data-testid="track-kpi-month-spent"
                  className="text-3xl font-light tracking-[-0.04em] tabular-nums text-foreground sm:text-4xl"
                >
                  {formatCurrency(snapshot.monthSpent, currencySymbol)}
                </p>
                <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                  {snapshot.transactionCount} transaction
                  {snapshot.transactionCount === 1 ? "" : "s"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-glass-edge/80 pt-3 text-[11px]">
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
                    {snapshot.isCurrentMonth ? "This week" : "Current week"}
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatCurrency(snapshot.weekSpent, currencySymbol)}
                  </span>
                </div>
              </div>
            </div>

            {/* Metric 2: Remaining this month */}
            <div className="flex flex-col justify-between gap-4 border-t border-glass-edge pt-5 sm:border-t-0 sm:pl-6 sm:pt-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Remaining this month
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-2xl border border-glass-edge bg-glass/70 text-foreground">
                  <PiggyBank className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div>
                <p
                  data-testid="kpi-remaining-month"
                  className={`text-3xl font-light tracking-[-0.04em] tabular-nums sm:text-4xl ${
                    remainingThisMonth < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {formatCurrency(remainingThisMonth, currencySymbol)}
                </p>
                <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                  Left from {formatCurrency(snapshot.availableAfterInvestments, currencySymbol)}{" "}
                  after investments
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-glass-edge/80 pt-3 text-[11px]">
                <div>
                  <span className="block text-muted-foreground">Monthly salary</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatCurrency(snapshot.salary, currencySymbol)}
                  </span>
                </div>
                <div>
                  <span className="block text-muted-foreground">Auto-invested</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatCurrency(snapshot.actualAutoInvested, currencySymbol)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Integrated Salary Allocation Bar */}
          {snapshot.salary > 0 && (
            <div className="mt-5 space-y-1.5 border-t border-glass-edge pt-3.5">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-foreground/10">
                <div
                  title={`Invested: ${formatCurrency(snapshot.actualAutoInvested, currencySymbol)}`}
                  className="h-full bg-cyan-500 transition-all duration-500"
                  style={{ width: `${investedPct}%` }}
                />
                <div
                  title={`Spent: ${formatCurrency(snapshot.monthSpent, currencySymbol)}`}
                  className="h-full bg-amber-500 transition-all duration-500"
                  style={{ width: `${spentPct}%` }}
                />
                <div
                  title={`Remaining: ${formatCurrency(snapshot.savingsLeft, currencySymbol)}`}
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${remainingPct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums text-muted-foreground">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-cyan-500" aria-hidden="true" />
                    Invested {formatPercent(snapshot.actualAutoInvested / salaryTotal, 0)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                    Spent {formatPercent(snapshot.monthSpent / salaryTotal, 0)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                    Remaining {formatPercent(snapshot.actualSavingsRate, 1)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </GlassCard>

        {/* Right: Company Claims Rail */}
        <GlassCard
          variant="panel"
          padding="none"
          style={{ "--box-delay": "70ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col justify-between border border-glass-edge p-4 sm:p-5 md:col-span-5 lg:col-span-4"
        >
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl border border-glass-edge bg-glass/70 text-foreground">
                  <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-medium text-foreground">Company Claims</h2>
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
                <span className="text-foreground">Marked as claim</span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(snapshot.claims.markedAmount, currencySymbol)}{" "}
                  <span className="font-normal text-muted-foreground">
                    ({snapshot.claims.markedCount})
                  </span>
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-amber-800 dark:text-amber-300">Applied</span>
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
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-glass-edge bg-glass/60 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-muted-foreground">
                Net after approved
              </span>
              <span
                data-testid="claims-net-after-approved"
                className="text-sm font-semibold tabular-nums text-foreground"
              >
                {formatCurrency(snapshot.claims.netAfterApprovedClaims, currencySymbol)}
              </span>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Tier 2: Full-Width Executive Graph Viewer with Unified Dropdown Switcher */}
      <GlassCard
        variant="panel"
        padding="none"
        data-testid="track-graph-viewer"
        style={{ "--box-delay": "130ms" } as CSSProperties}
        className="frost-panel box-lens-open border border-glass-edge p-4 sm:p-6"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-glass-edge pb-4 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-glass-edge bg-glass/70 text-foreground">
              <ActiveGraphIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-medium text-foreground">{activeGraphMeta.label}</h2>

            {/* Contextual Live Stat Pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
              {graphView === "daily" && (
                <>
                  <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5">
                    Total{" "}
                    <strong className="font-semibold text-foreground">
                      {formatCurrency(snapshot.monthSpent, currencySymbol)}
                    </strong>
                  </span>
                  <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5">
                    End Balance{" "}
                    <strong
                      className={`font-semibold ${
                        endingBalance < 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {formatCurrency(endingBalance, currencySymbol)}
                    </strong>
                  </span>
                </>
              )}

              {graphView === "category" && (
                <>
                  <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5">
                    {snapshot.monthStartIso.slice(5)} – {snapshot.monthEndIso.slice(5)}
                  </span>
                  <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5">
                    {activeCategoryChartData.length} active
                  </span>
                </>
              )}

              {graphView === "payment" && (
                <>
                  <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5">
                    Total{" "}
                    <strong className="font-semibold text-foreground">
                      {formatCurrency(snapshot.monthSpent, currencySymbol)}
                    </strong>
                  </span>
                  <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5">
                    {activePaymentMethodsCount} active
                    {topPaymentMethod && topPaymentMethod.spent > 0
                      ? ` · Top: ${topPaymentMethod.method} (${formatPercent(topPaymentMethod.shareOfMonth, 0)})`
                      : ""}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Easy Liquid Glass Graph Dropdown Switcher */}
          <div className="shrink-0">
            <Select value={graphView} onValueChange={handleSelectGraphView}>
              <SelectTrigger
                data-testid="graph-viewer-select"
                aria-label="Select graph view"
                className="glass-input settings-trigger-btn h-9 w-full rounded-full border-glass-edge px-4 text-xs font-medium md:w-[270px]"
              >
                <SelectValue placeholder="Choose graph" />
              </SelectTrigger>
              <SelectContent align="end" className="z-[100]">
                {GRAPH_VIEW_OPTIONS.map(({ key, label, icon: OptionIcon }) => (
                  <SelectItem key={key} value={key} className="rounded-xl text-xs">
                    <span className="inline-flex items-center gap-2">
                      <OptionIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Animated Wide Chart Viewport */}
        <div ref={graphPanelRef} className="pt-4">
          <div key={graphView} className="graph-viewer-stage">
            {graphView === "daily" && (
              <Suspense
                fallback={
                  <div className="h-[240px] w-full animate-pulse rounded-2xl bg-foreground/5 sm:h-[280px] lg:h-[320px]" />
                }
              >
                <DailySpendChart
                  data={dailyChartData}
                  currencySymbol={currencySymbol}
                  watchKey={snapshot.monthStartIso}
                />
              </Suspense>
            )}

            {graphView === "category" && (
              <div className="space-y-4">
                {activeCategoryChartData.length === 0 ? (
                  <div className="flex h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-glass-edge text-center text-xs text-muted-foreground sm:h-[280px] lg:h-[320px]">
                    <p>No active category spending in {snapshot.monthLabel}.</p>
                  </div>
                ) : (
                  <>
                    <Suspense
                      fallback={
                        <div className="h-[240px] w-full animate-pulse rounded-2xl bg-foreground/5 sm:h-[280px] lg:h-[320px]" />
                      }
                    >
                      <CategorySpendChart
                        data={activeCategoryChartData}
                        currencySymbol={currencySymbol}
                        watchKey={snapshot.monthStartIso}
                      />
                    </Suspense>

                    <div className="flex flex-wrap items-center gap-2 border-t border-glass-edge pt-3">
                      {activeCategoryChartData.map((cat) => (
                        <button
                          key={cat.fullName}
                          type="button"
                          onClick={() =>
                            onNavigateTab("expenses", { category: cat.fullName })
                          }
                          className="glass settings-trigger-btn liquid-press inline-flex cursor-pointer items-center gap-2 rounded-full border border-glass-edge px-3 py-1 text-xs"
                        >
                          <span className="font-medium text-foreground">{cat.fullName}</span>
                          <span className="tabular-nums text-muted-foreground">
                            {formatCurrency(cat.spent, currencySymbol)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {graphView === "payment" && (
              <div className="space-y-4">
                <Suspense
                  fallback={
                    <div className="h-[320px] w-full animate-pulse rounded-2xl bg-foreground/5" />
                  }
                >
                  <PaymentMethodsChart
                    data={paymentChartData}
                    currencySymbol={currencySymbol}
                    watchKey={snapshot.monthStartIso}
                  />
                </Suspense>

                <div className="grid grid-cols-2 gap-2.5 border-t border-glass-edge pt-3.5 sm:grid-cols-3 lg:grid-cols-6">
                  {snapshot.paymentMethodBreakdown.map((pm) => {
                    const shareStr =
                      snapshot.monthSpent !== 0 ? formatPercent(pm.shareOfMonth, 0) : "0%";
                    return (
                      <div
                        key={pm.method}
                        className="glass flex flex-col justify-between rounded-2xl border border-glass-edge px-3 py-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-medium text-foreground">{pm.method}</span>
                          <span className="tabular-nums text-[10px] text-muted-foreground">
                            {shareStr}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold tabular-nums text-foreground">
                          {formatCurrency(pm.spent, currencySymbol)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
