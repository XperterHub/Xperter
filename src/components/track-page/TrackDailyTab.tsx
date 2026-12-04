import { lazy, Suspense, useMemo, useState, type CSSProperties } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import {
  formatCurrency,
  type DailySpendingRow,
  type TrackDashboardSnapshot,
} from "@/lib/track-tracker";

const DailySpendChart = lazy(() =>
  import("./TrackCharts").then((m) => ({ default: m.DailySpendChart })),
);

interface TrackDailyTabProps {
  snapshot: TrackDashboardSnapshot;
  currencySymbol: string;
  onSelectDay: (row: DailySpendingRow) => void;
  onQuickAddOnDate: (dateIso: string) => void;
}

export function TrackDailyTab({
  snapshot,
  currencySymbol,
  onSelectDay,
  onQuickAddOnDate,
}: TrackDailyTabProps) {
  const [activityOnly, setActivityOnly] = useState(false);

  const visibleRows = useMemo(
    () =>
      activityOnly
        ? snapshot.dailyRows.filter((r) => r.spent !== 0 || r.invested !== 0 || r.isToday)
        : snapshot.dailyRows,
    [activityOnly, snapshot.dailyRows],
  );

  const chartData = useMemo(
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

  const endingBalance =
    snapshot.dailyRows[snapshot.dailyRows.length - 1]?.balanceLeft ?? snapshot.savingsLeft;

  return (
    <div className="space-y-4">
      {/* Header Summary & Filter */}
      <GlassCard
        variant="panel"
        padding="sm"
        style={{ "--box-delay": "0ms" } as CSSProperties}
        className="frost-panel box-lens-open flex flex-col justify-between gap-3 border border-glass-edge sm:flex-row sm:items-center"
      >
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <span>Daily Spending — {snapshot.monthLabel}</span>
        </h2>

        <div className="inline-flex self-start rounded-full border border-glass-edge bg-glass/60 p-1 sm:self-auto">
          <button
            type="button"
            onClick={() => setActivityOnly(false)}
            className={`liquid-press h-8 cursor-pointer rounded-full px-3 text-xs font-semibold transition-all ${
              !activityOnly ? "btn-ink shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            All Days ({snapshot.daysInMonth})
          </button>
          <button
            type="button"
            onClick={() => setActivityOnly(true)}
            className={`liquid-press h-8 cursor-pointer rounded-full px-3 text-xs font-semibold transition-all ${
              activityOnly ? "btn-ink shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Active Only
          </button>
        </div>
      </GlassCard>

      {/* Daily Spend & Balance Trajectory Chart */}
      <GlassCard
        variant="panel"
        padding="md"
        style={{ "--box-delay": "50ms" } as CSSProperties}
        className="frost-panel box-lens-open border border-glass-edge"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-foreground">Daily Spend &amp; Remaining Balance</span>
          <div className="flex flex-wrap items-center gap-4 text-[11px] tabular-nums text-muted-foreground">
            <span>
              Total Spent:{" "}
              <strong className="text-foreground">
                {formatCurrency(snapshot.monthSpent, currencySymbol)}
              </strong>
            </span>
            <span>
              Invested:{" "}
              <strong className="text-emerald-700 dark:text-emerald-300">
                {formatCurrency(snapshot.actualAutoInvested, currencySymbol)}
              </strong>
            </span>
            <span>
              End Balance:{" "}
              <strong
                className={
                  endingBalance < 0
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-foreground"
                }
              >
                {formatCurrency(endingBalance, currencySymbol)}
              </strong>
            </span>
          </div>
        </div>

        <Suspense
          fallback={<div className="h-[220px] w-full animate-pulse rounded-2xl bg-foreground/5" />}
        >
          <DailySpendChart data={chartData} currencySymbol={currencySymbol} />
        </Suspense>
      </GlassCard>

      {/* Daily Ledger Table */}
      <GlassCard
        variant="panel"
        padding="sm"
        style={{ "--box-delay": "100ms" } as CSSProperties}
        className="frost-panel box-lens-open border border-glass-edge"
      >
        <div className="glass-scroll overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-glass-edge text-[11px] font-medium text-muted-foreground">
                <th className="py-2.5 pr-3">Date</th>
                <th className="px-3 py-2.5">Day</th>
                <th className="px-3 py-2.5 text-right">Spent</th>
                <th className="px-3 py-2.5 text-right">Cumulative</th>
                <th className="px-3 py-2.5 text-right">Budget Pace</th>
                <th className="px-3 py-2.5 text-right">Invested</th>
                <th className="px-3 py-2.5 text-right">Balance Left</th>
                <th className="py-2.5 pl-3 text-right">Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-glass-edge/60">
              {visibleRows.map((row) => (
                <tr
                  key={row.date}
                  data-testid={`daily-row-${row.date}`}
                  onClick={() => onSelectDay(row)}
                  className={`cursor-pointer transition-colors ${
                    row.isToday
                      ? "bg-primary/10 hover:bg-primary/15"
                      : "hover:bg-glass/60"
                  }`}
                >
                  <td className="whitespace-nowrap py-2.5 pr-3 font-medium tabular-nums text-foreground">
                    <span>{row.date}</span>
                    {row.isToday && (
                      <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                        Today
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground">{row.dayShort}</td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                    {row.spent !== 0 ? (
                      <span
                        className={
                          row.spent < 0
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-foreground"
                        }
                      >
                        {formatCurrency(row.spent, currencySymbol)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {formatCurrency(0, currencySymbol)}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {formatCurrency(row.cumulativeSpent, currencySymbol)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {formatCurrency(row.budgetPace, currencySymbol)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">
                    {row.invested > 0 ? (
                      <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                        {formatCurrency(row.invested, currencySymbol)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        {formatCurrency(0, currencySymbol)}
                      </span>
                    )}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-medium tabular-nums ${
                      row.balanceLeft < 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-foreground"
                    }`}
                  >
                    {formatCurrency(row.balanceLeft, currencySymbol)}
                  </td>
                  <td
                    className="py-2.5 pl-3 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Add expense on ${row.date}`}
                      title={`Log expense on ${row.date}`}
                      onClick={() => onQuickAddOnDate(row.date)}
                      className="settings-trigger-btn h-7 w-7 rounded-xl text-muted-foreground hover:text-foreground"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-glass-edge font-semibold text-foreground">
                <td className="py-2.5 pr-3" colSpan={2}>
                  Month Summary
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {formatCurrency(snapshot.monthSpent, currencySymbol)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                  {formatCurrency(snapshot.monthSpent, currencySymbol)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                  {formatCurrency(snapshot.totalMonthlyBudget, currencySymbol)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatCurrency(snapshot.actualAutoInvested, currencySymbol)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right tabular-nums ${
                    endingBalance < 0 ? "text-rose-600 dark:text-rose-400" : ""
                  }`}
                >
                  {formatCurrency(endingBalance, currencySymbol)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
