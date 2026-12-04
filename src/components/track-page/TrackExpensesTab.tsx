import { useMemo, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  CloudCheck,
  Copy,
  Edit3,
  ExternalLink,
  Receipt,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatCurrency,
  roundCurrency,
  type ClaimStatus,
  type TrackCategoryConfig,
  type TrackExpense,
  type TrackPaymentMethod,
} from "@/lib/track-tracker";

export type ClaimFilterOption =
  | "all"
  | "Yes"
  | "Applied"
  | "Approved"
  | "Rejected"
  | "No";

interface TrackExpensesTabProps {
  allExpenses: TrackExpense[];
  monthExpenses: TrackExpense[];
  monthLabel: string;
  categories: TrackCategoryConfig[];
  paymentMethods: TrackPaymentMethod[];
  currencySymbol: string;
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  claimFilter: ClaimFilterOption;
  onClaimFilterChange: (value: ClaimFilterOption) => void;
  onEdit: (expense: TrackExpense) => void;
  onDuplicate: (expense: TrackExpense) => void;
  onDeleteRequest: (expense: TrackExpense) => void;
  onQuickClaimStatusChange: (expenseId: string, nextStatus: ClaimStatus) => void;
}

export function TrackExpensesTab({
  allExpenses,
  monthExpenses,
  monthLabel,
  categories,
  paymentMethods,
  currencySymbol,
  categoryFilter,
  onCategoryFilterChange,
  claimFilter,
  onClaimFilterChange,
  onEdit,
  onDuplicate,
  onDeleteRequest,
  onQuickClaimStatusChange,
}: TrackExpensesTabProps) {
  const isMobile = useIsMobile();
  const [scope, setScope] = useState<"month" | "all">("month");
  const [searchQuery, setSearchQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"date-desc" | "date-asc" | "amount-desc" | "amount-asc">(
    "date-desc",
  );

  const sourceList = scope === "month" ? monthExpenses : allExpenses;

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = sourceList.filter((exp) => {
      if (categoryFilter !== "all" && exp.category.toLowerCase() !== categoryFilter.toLowerCase()) {
        return false;
      }
      if (methodFilter !== "all" && exp.paymentMethod.toLowerCase() !== methodFilter.toLowerCase()) {
        return false;
      }
      if (claimFilter === "Yes" && exp.claim !== "Yes") return false;
      if (claimFilter === "No" && exp.claim !== "No") return false;
      if (
        (claimFilter === "Applied" || claimFilter === "Approved" || claimFilter === "Rejected") &&
        (exp.claim !== "Yes" || exp.claimStatus !== claimFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        exp.description.toLowerCase().includes(q) ||
        exp.category.toLowerCase().includes(q) ||
        exp.paymentMethod.toLowerCase().includes(q) ||
        exp.from.toLowerCase().includes(q) ||
        exp.to.toLowerCase().includes(q) ||
        exp.date.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "date-asc") {
        return a.date !== b.date ? a.date.localeCompare(b.date) : a.createdAt - b.createdAt;
      }
      if (sortBy === "amount-desc") {
        return b.amount - a.amount;
      }
      if (sortBy === "amount-asc") {
        return a.amount - b.amount;
      }
      return b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt;
    });
  }, [sourceList, categoryFilter, methodFilter, claimFilter, searchQuery, sortBy]);

  const filteredSum = useMemo(
    () => roundCurrency(filteredExpenses.reduce((s, e) => s + e.amount, 0)),
    [filteredExpenses],
  );

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    categoryFilter !== "all" ||
    methodFilter !== "all" ||
    claimFilter !== "all";

  const clearFilters = () => {
    setSearchQuery("");
    onCategoryFilterChange("all");
    setMethodFilter("all");
    onClaimFilterChange("all");
  };

  return (
    <div className="space-y-4">
      {/* Toolbar & Filters */}
      <GlassCard
        variant="panel"
        padding="sm"
        style={{ "--box-delay": "0ms" } as CSSProperties}
        className="frost-panel box-lens-open space-y-3 border border-glass-edge"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Scope Toggle + Summary */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-full border border-glass-edge bg-glass/60 p-1">
              <button
                type="button"
                onClick={() => setScope("month")}
                className={`liquid-press h-8 cursor-pointer rounded-full px-3.5 text-xs font-semibold transition-all ${
                  scope === "month"
                    ? "btn-ink shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {monthLabel} ({monthExpenses.length})
              </button>
              <button
                type="button"
                onClick={() => setScope("all")}
                className={`liquid-press h-8 cursor-pointer rounded-full px-3.5 text-xs font-semibold transition-all ${
                  scope === "all"
                    ? "btn-ink shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All months ({allExpenses.length})
              </button>
            </div>

            <div className="rounded-full border border-glass-edge bg-glass/50 px-3 py-1 text-xs tabular-nums">
              <span className="text-muted-foreground">Showing </span>
              <span className="font-semibold text-foreground">{filteredExpenses.length}</span>
              <span className="text-muted-foreground"> · Net </span>
              <span className="font-semibold text-foreground">
                {formatCurrency(filteredSum, currencySymbol)}
              </span>
            </div>
          </div>

          {/* Aligned Search Bar */}
          <div className="glass-input flex h-9 w-full items-center gap-2 rounded-full border border-glass-edge px-3.5 lg:ml-auto lg:w-80">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Input
              type="text"
              aria-label="Search expenses"
              placeholder="Search description, place..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-7 flex-1 border-none bg-transparent p-0 text-xs shadow-none focus-visible:ring-0"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="cursor-pointer text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Selects */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <div className="sm:w-44">
            <Select value={categoryFilter} onValueChange={onCategoryFilterChange}>
              <SelectTrigger aria-label="Filter by category" className="glass-input h-9 rounded-full border-glass-edge text-xs">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="rounded-xl text-xs">
                  All Categories
                </SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.name} className="rounded-xl text-xs">
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="sm:w-36">
            <Select value={methodFilter} onValueChange={setMethodFilter}>
              <SelectTrigger aria-label="Filter by payment method" className="glass-input h-9 rounded-full border-glass-edge text-xs">
                <SelectValue placeholder="All methods" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="rounded-xl text-xs">
                  All Methods
                </SelectItem>
                {paymentMethods.map((m) => (
                  <SelectItem key={m} value={m} className="rounded-xl text-xs">
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="sm:w-40">
            <Select
              value={claimFilter}
              onValueChange={(v) => onClaimFilterChange(v as ClaimFilterOption)}
            >
              <SelectTrigger aria-label="Filter by claim status" className="glass-input h-9 rounded-full border-glass-edge text-xs">
                <SelectValue placeholder="All claims" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all" className="rounded-xl text-xs">
                  All Claims
                </SelectItem>
                <SelectItem value="Yes" className="rounded-xl text-xs">
                  Claims Only (Yes)
                </SelectItem>
                <SelectItem value="Applied" className="rounded-xl text-xs">
                  Applied (Waiting)
                </SelectItem>
                <SelectItem value="Approved" className="rounded-xl text-xs">
                  Approved
                </SelectItem>
                <SelectItem value="Rejected" className="rounded-xl text-xs">
                  Rejected
                </SelectItem>
                <SelectItem value="No" className="rounded-xl text-xs">
                  Personal (No claim)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="sm:w-40">
            <Select
              value={sortBy}
              onValueChange={(v) =>
                setSortBy(v as "date-desc" | "date-asc" | "amount-desc" | "amount-asc")
              }
            >
              <SelectTrigger aria-label="Sort expenses" className="glass-input h-9 rounded-full border-glass-edge text-xs">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date-desc" className="rounded-xl text-xs">
                  Date (Newest)
                </SelectItem>
                <SelectItem value="date-asc" className="rounded-xl text-xs">
                  Date (Oldest)
                </SelectItem>
                <SelectItem value="amount-desc" className="rounded-xl text-xs">
                  Amount (High–Low)
                </SelectItem>
                <SelectItem value="amount-asc" className="rounded-xl text-xs">
                  Amount (Low–High)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="col-span-2 h-9 rounded-full text-xs text-muted-foreground hover:text-foreground sm:col-auto"
            >
              Clear filters
            </Button>
          )}
        </div>
      </GlassCard>

      {/* Ledger Table / Cards */}
      <GlassCard
        variant="panel"
        padding="sm"
        style={{ "--box-delay": "60ms" } as CSSProperties}
        className="frost-panel box-lens-open border border-glass-edge"
      >
        {filteredExpenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-glass-edge bg-glass/60 text-muted-foreground">
              <Receipt className="h-6 w-6 opacity-70" aria-hidden="true" />
            </div>
            <h3 className="mt-3 text-base font-medium text-foreground">
              {hasActiveFilters ? "No matching entries" : "No expenses logged yet"}
            </h3>
            {hasActiveFilters && (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="glass settings-trigger-btn h-9 rounded-full border border-glass-edge px-4 text-xs"
                >
                  Clear filters
                </Button>
              </div>
            )}
          </div>
        ) : !isMobile ? (
            <div className="glass-scroll overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-glass-edge text-[11px] font-medium text-muted-foreground">
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Description &amp; Route</th>
                    <th className="px-3 py-2.5">Method</th>
                    <th className="px-3 py-2.5">Claim</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-glass-edge/60">
                  {filteredExpenses.map((exp) => {
                    const hasRoute =
                      (exp.from && exp.from !== "-") || (exp.to && exp.to !== "-");
                    const isRefund = exp.amount < 0;
                    return (
                      <tr
                        key={exp.id}
                        data-testid={`expense-row-${exp.id}`}
                        className="transition-colors hover:bg-glass/50"
                      >
                        <td className="whitespace-nowrap py-3 pr-3 font-medium tabular-nums text-foreground">
                          {exp.date}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <span className="inline-flex rounded-full border border-glass-edge bg-glass/70 px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                            {exp.category}
                          </span>
                        </td>
                        <td className="max-w-[280px] px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-medium text-foreground">{exp.description}</p>
                            {exp.driveWebViewLink ? (
                              <a
                                href={exp.driveWebViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                              >
                                <CloudCheck className="h-3 w-3" aria-hidden="true" />
                                <span>Receipt</span>
                                <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                              </a>
                            ) : exp.receiptFileName ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-glass-edge bg-glass/60 px-2 py-0.5 text-[10px] text-muted-foreground">
                                {exp.receiptFileName}
                              </span>
                            ) : null}
                          </div>
                          {hasRoute && (
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                              <span className="truncate">{exp.from || "—"}</span>
                              <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{exp.to || "—"}</span>
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">
                          {exp.paymentMethod}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          {exp.claim === "Yes" ? (
                            <Select
                              value={exp.claimStatus || "unset"}
                              onValueChange={(val) =>
                                onQuickClaimStatusChange(
                                  exp.id,
                                  val === "unset" ? "" : (val as ClaimStatus),
                                )
                              }
                            >
                              <SelectTrigger
                                aria-label={`Claim status for ${exp.description}`}
                                className={`h-7 w-28 rounded-full border px-2.5 text-[11px] font-semibold ${
                                  exp.claimStatus === "Approved"
                                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : exp.claimStatus === "Rejected"
                                      ? "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                      : exp.claimStatus === "Applied"
                                        ? "border-amber-500/40 bg-amber-500/18 text-amber-800 dark:text-amber-300"
                                        : "border-glass-edge bg-glass/70 text-foreground"
                                }`}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Applied" className="rounded-xl text-xs">
                                  Applied
                                </SelectItem>
                                <SelectItem value="Approved" className="rounded-xl text-xs">
                                  Approved
                                </SelectItem>
                                <SelectItem value="Rejected" className="rounded-xl text-xs">
                                  Rejected
                                </SelectItem>
                                <SelectItem value="unset" className="rounded-xl text-xs">
                                  Not set
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">No</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums">
                          <span
                            className={
                              isRefund
                                ? "rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300"
                                : "text-foreground"
                            }
                          >
                            {formatCurrency(exp.amount, currencySymbol)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${exp.description}`}
                              title="Edit"
                              onClick={() => onEdit(exp)}
                              className="settings-trigger-btn h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Duplicate ${exp.description}`}
                              title="Duplicate"
                              onClick={() => onDuplicate(exp)}
                              className="settings-trigger-btn h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground"
                            >
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete ${exp.description}`}
                              title="Delete"
                              onClick={() => onDeleteRequest(exp)}
                              className="settings-trigger-btn h-8 w-8 rounded-xl text-muted-foreground hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
        ) : (
            <div className="space-y-2.5">
              {filteredExpenses.map((exp) => {
                const hasRoute =
                  (exp.from && exp.from !== "-") || (exp.to && exp.to !== "-");
                const isRefund = exp.amount < 0;
                return (
                  <div
                    key={exp.id}
                    className="glass rounded-2xl border border-glass-edge p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs font-semibold text-foreground">{exp.description}</p>
                          {exp.driveWebViewLink ? (
                            <a
                              href={exp.driveWebViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                            >
                              <CloudCheck className="h-3 w-3" aria-hidden="true" />
                              <span>Receipt</span>
                              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                            </a>
                          ) : exp.receiptFileName ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-glass-edge bg-glass/60 px-2 py-0.5 text-[10px] text-muted-foreground">
                              {exp.receiptFileName}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                          {exp.date} · {exp.category} · {exp.paymentMethod}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-sm font-semibold tabular-nums ${
                          isRefund
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-foreground"
                        }`}
                      >
                        {formatCurrency(exp.amount, currencySymbol)}
                      </span>
                    </div>

                    {hasRoute && (
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                        <span className="truncate">{exp.from || "—"}</span>
                        <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{exp.to || "—"}</span>
                      </p>
                    )}

                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-glass-edge/60 pt-2">
                      <div>
                        {exp.claim === "Yes" ? (
                          <Select
                            value={exp.claimStatus || "unset"}
                            onValueChange={(val) =>
                              onQuickClaimStatusChange(
                                exp.id,
                                val === "unset" ? "" : (val as ClaimStatus),
                              )
                            }
                          >
                            <SelectTrigger
                              aria-label={`Claim status for ${exp.description}`}
                              className={`h-7 w-28 rounded-full border px-2.5 text-[11px] font-semibold ${
                                exp.claimStatus === "Approved"
                                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  : exp.claimStatus === "Rejected"
                                    ? "border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                    : exp.claimStatus === "Applied"
                                      ? "border-amber-500/40 bg-amber-500/18 text-amber-800 dark:text-amber-300"
                                      : "border-glass-edge bg-glass/70 text-foreground"
                              }`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Applied" className="rounded-xl text-xs">
                                Applied
                              </SelectItem>
                              <SelectItem value="Approved" className="rounded-xl text-xs">
                                Approved
                              </SelectItem>
                              <SelectItem value="Rejected" className="rounded-xl text-xs">
                                Rejected
                              </SelectItem>
                              <SelectItem value="unset" className="rounded-xl text-xs">
                                Not set
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Personal</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${exp.description}`}
                          onClick={() => onEdit(exp)}
                          className="h-9 w-9 rounded-xl"
                        >
                          <Edit3 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Duplicate ${exp.description}`}
                          onClick={() => onDuplicate(exp)}
                          className="h-9 w-9 rounded-xl"
                        >
                          <Copy className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${exp.description}`}
                          onClick={() => onDeleteRequest(exp)}
                          className="h-9 w-9 rounded-xl text-rose-600 dark:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
        )}
      </GlassCard>
    </div>
  );
}
