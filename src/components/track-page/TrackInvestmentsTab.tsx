import { type CSSProperties } from "react";
import { Edit3, PiggyBank, Plus, Repeat, Trash2, Wallet } from "lucide-react";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  formatCurrency,
  type TrackDashboardSnapshot,
  type TrackInvestment,
} from "@/lib/track-tracker";

interface TrackInvestmentsTabProps {
  snapshot: TrackDashboardSnapshot;
  currencySymbol: string;
  onOpenAdd: () => void;
  onEdit: (investment: TrackInvestment) => void;
  onToggleAutoPay: (investmentId: string, nextAutoPay: boolean) => void;
  onDeleteRequest: (investment: TrackInvestment) => void;
}

export function TrackInvestmentsTab({
  snapshot,
  currencySymbol,
  onOpenAdd,
  onEdit,
  onToggleAutoPay,
  onDeleteRequest,
}: TrackInvestmentsTabProps) {
  const isMobile = useIsMobile();

  return (
    <div className="space-y-4">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlassCard
          variant="panel"
          padding="sm"
          style={{ "--box-delay": "0ms" } as CSSProperties}
          className="frost-panel box-lens-open border border-glass-edge"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Monthly salary</span>
            <Wallet className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-light tracking-[-0.03em] tabular-nums text-foreground">
            {formatCurrency(snapshot.salary, currencySymbol)}
          </p>
        </GlassCard>

        <GlassCard
          variant="panel"
          padding="sm"
          style={{ "--box-delay": "50ms" } as CSSProperties}
          className="frost-panel box-lens-open border border-glass-edge"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Deducted this month</span>
            <PiggyBank className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <p
            data-testid="track-invest-deducted"
            className="mt-2 text-2xl font-light tracking-[-0.03em] tabular-nums text-emerald-700 dark:text-emerald-300"
          >
            {formatCurrency(snapshot.actualAutoInvested, currencySymbol)}
          </p>
        </GlassCard>

        <GlassCard
          variant="panel"
          padding="sm"
          style={{ "--box-delay": "100ms" } as CSSProperties}
          className="frost-panel box-lens-open border border-glass-edge"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Salary after investments
            </span>
            <Wallet className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
          <p
            data-testid="salary-after-investments"
            className="mt-2 text-2xl font-light tracking-[-0.03em] tabular-nums text-foreground"
          >
            {formatCurrency(snapshot.availableAfterInvestments, currencySymbol)}
          </p>
        </GlassCard>

        <GlassCard
          variant="panel"
          padding="sm"
          style={{ "--box-delay": "150ms" } as CSSProperties}
          className="frost-panel box-lens-open border border-glass-edge"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Active auto-payments</span>
            <Repeat className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-light tracking-[-0.03em] tabular-nums text-foreground">
            {snapshot.activeAutoPaymentsCount}
          </p>
        </GlassCard>
      </div>

      {/* Investments List */}
      <GlassCard
        variant="panel"
        padding="md"
        style={{ "--box-delay": "180ms" } as CSSProperties}
        className="frost-panel box-lens-open border border-glass-edge"
      >
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-medium text-foreground">
              Investments &amp; Auto-Pay Rules — {snapshot.monthLabel}
            </h2>
            <p className="text-xs text-muted-foreground">
              Plans with Auto-pay enabled deduct automatically on their scheduled day in Cash Flow and Daily Spending.
            </p>
          </div>
          <Button
            type="button"
            onClick={onOpenAdd}
            className="btn-ink settings-trigger-btn h-9 gap-1.5 self-start rounded-full px-4 text-xs font-semibold sm:self-auto"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Investment</span>
          </Button>
        </div>

        {snapshot.investmentRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-glass-edge py-12 text-center">
            <PiggyBank className="h-8 w-8 text-muted-foreground opacity-60" aria-hidden="true" />
            <h3 className="mt-3 text-base font-medium text-foreground">No investments added</h3>
            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              Add SIPs, index funds, gold, or one-time investments and toggle Auto-pay as needed.
            </p>
            <Button
              type="button"
              onClick={onOpenAdd}
              className="btn-ink settings-trigger-btn mt-4 h-9 rounded-full px-4 text-xs font-semibold"
            >
              Add Investment
            </Button>
          </div>
        ) : !isMobile ? (
          <>
            {/* Desktop Table */}
            <div className="glass-scroll overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-glass-edge text-[11px] font-medium text-muted-foreground">
                    <th className="py-2.5 pr-3">Investment Name</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5">Plan</th>
                    <th className="px-3 py-2.5">Start Date</th>
                    <th className="px-3 py-2.5 text-center">Auto-pay</th>
                    <th className="px-3 py-2.5 text-right">Payments ({snapshot.monthLabel.split(" ")[0]})</th>
                    <th className="px-3 py-2.5 text-right">Deducted</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-glass-edge/60">
                  {snapshot.investmentRows.map(({ investment, paymentsThisMonth, deductedThisMonth, paymentDates }) => (
                    <tr
                      key={investment.id}
                      data-testid={`investment-row-${investment.id}`}
                      className="transition-colors hover:bg-glass/50"
                    >
                      <td className="py-3 pr-3 font-medium text-foreground">
                        {investment.name}
                      </td>
                      <td className="px-3 py-3">
                        <span className="rounded-full border border-glass-edge bg-glass/70 px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                          {investment.category}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right font-medium tabular-nums text-foreground">
                        {formatCurrency(investment.amountPerPayment, currencySymbol)}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{investment.plan}</td>
                      <td className="px-3 py-3 tabular-nums text-muted-foreground">
                        {investment.startDate}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="inline-flex items-center gap-2">
                          <Switch
                            checked={investment.autoPay}
                            aria-label={`Toggle auto-pay for ${investment.name}`}
                            onCheckedChange={(checked) => onToggleAutoPay(investment.id, checked)}
                          />
                          <span className="w-7 text-left text-[11px] font-medium text-muted-foreground">
                            {investment.autoPay ? "Yes" : "No"}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">
                        {paymentsThisMonth}
                        {investment.autoPay && paymentDates.length > 0 && (
                          <span className="block text-[10px] text-muted-foreground/80">
                            {paymentDates.map((d) => d.slice(8)).join(", ")}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums text-foreground">
                        {formatCurrency(deductedThisMonth, currencySymbol)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${investment.name}`}
                            onClick={() => onEdit(investment)}
                            className="settings-trigger-btn h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${investment.name}`}
                            onClick={() => onDeleteRequest(investment)}
                            className="settings-trigger-btn h-8 w-8 rounded-xl text-muted-foreground hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-glass-edge font-semibold text-foreground">
                    <td className="py-2.5 pr-3" colSpan={7}>
                      Total Deducted From Salary ({snapshot.monthLabel})
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 dark:text-emerald-300">
                      {formatCurrency(snapshot.actualAutoInvested, currencySymbol)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-glass-edge bg-glass/60 px-4 py-3 text-xs">
              <span className="text-muted-foreground">
                Salary left after planned budgets &amp; auto-investments
              </span>
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {formatCurrency(snapshot.plannedSavingsLeft, currencySymbol)}
              </span>
            </div>
          </>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="space-y-2.5">
              {snapshot.investmentRows.map(({ investment, paymentsThisMonth, deductedThisMonth }) => (
                <div
                  key={investment.id}
                  className="glass rounded-2xl border border-glass-edge p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-foreground">{investment.name}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {investment.category} · {investment.plan} · Starts {investment.startDate}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-foreground">
                      {formatCurrency(investment.amountPerPayment, currencySymbol)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-glass-edge/60 pt-2.5">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={investment.autoPay}
                        aria-label={`Toggle auto-pay for ${investment.name}`}
                        onCheckedChange={(checked) => onToggleAutoPay(investment.id, checked)}
                      />
                      <span className="text-[11px] text-muted-foreground">
                        Auto-pay ({paymentsThisMonth}x = {formatCurrency(deductedThisMonth, currencySymbol)})
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${investment.name}`}
                        onClick={() => onEdit(investment)}
                        className="h-9 w-9 rounded-xl"
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${investment.name}`}
                        onClick={() => onDeleteRequest(investment)}
                        className="h-9 w-9 rounded-xl text-rose-600 dark:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-glass-edge bg-glass/60 px-4 py-3 text-xs">
              <span className="text-muted-foreground">
                Salary left after planned budgets &amp; auto-investments
              </span>
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {formatCurrency(snapshot.plannedSavingsLeft, currencySymbol)}
              </span>
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
}
