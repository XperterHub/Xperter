import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  MapPin,
  PiggyBank,
  Plus,
  Receipt,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { animateLiquidCollapse, animateLiquidExpand } from "./track-motion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  playSettingsLiquidSound,
  triggerSettingsHaptic,
} from "@/components/SettingsControl";
import {
  DEFAULT_INVESTMENT_CATEGORIES,
  formatCurrency,
  formatReadableDate,
  getInvestmentDatesInMonth,
  parseIsoDate,
  roundCurrency,
  type ClaimFlag,
  type ClaimStatus,
  type DailySpendingRow,
  type InvestmentPlan,
  type TrackCategoryConfig,
  type TrackExpense,
  type TrackInvestment,
  type TrackPaymentMethod,
} from "@/lib/track-tracker";

// ----------------------------------------------------------------------------
// Add / Edit Expense Modal
// ----------------------------------------------------------------------------
export interface ExpenseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialExpense: TrackExpense | null;
  defaultDate: string;
  categories: TrackCategoryConfig[];
  paymentMethods: TrackPaymentMethod[];
  currencySymbol: string;
  onSave: (expense: Omit<TrackExpense, "id" | "createdAt">, existingId?: string) => void;
}

interface ExpenseFormErrors {
  date?: string | undefined;
  amount?: string | undefined;
  category?: string | undefined;
  description?: string | undefined;
}

export function ExpenseModal({
  open,
  onOpenChange,
  initialExpense,
  defaultDate,
  categories,
  paymentMethods,
  currencySymbol,
  onSave,
}: ExpenseModalProps) {
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const travelFieldsRef = useRef<HTMLDivElement>(null);
  const shouldAnimateTravelRef = useRef(false);

  const [date, setDate] = useState(defaultDate);
  const [category, setCategory] = useState(categories[0]?.name ?? "Food & Dining");
  const [description, setDescription] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>(paymentMethods[1] ?? "UPI");
  const [amountStr, setAmountStr] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [renderTravelFields, setRenderTravelFields] = useState(false);
  const [claim, setClaim] = useState<ClaimFlag>("No");
  const [claimStatus, setClaimStatus] = useState<ClaimStatus>("");
  const [errors, setErrors] = useState<ExpenseFormErrors>({});

  const isTravelCategory = category.trim().toLowerCase() === "travel";

  useEffect(() => {
    if (!open) return;
    shouldAnimateTravelRef.current = false;
    if (initialExpense) {
      const nextCat = initialExpense.category || (categories[0]?.name ?? "Other");
      setDate(initialExpense.date);
      setCategory(nextCat);
      setDescription(initialExpense.description);
      setPaymentMethod(initialExpense.paymentMethod || "UPI");
      setAmountStr(String(initialExpense.amount));
      setFrom(initialExpense.from);
      setTo(initialExpense.to);
      setRenderTravelFields(nextCat.trim().toLowerCase() === "travel");
      setClaim(initialExpense.claim);
      setClaimStatus(initialExpense.claim === "Yes" ? initialExpense.claimStatus : "");
    } else {
      const nextCat = categories[0]?.name ?? "Food & Dining";
      setDate(defaultDate);
      setCategory(nextCat);
      setDescription("");
      setPaymentMethod(paymentMethods.includes("UPI") ? "UPI" : (paymentMethods[0] ?? "Cash"));
      setAmountStr("");
      setFrom("");
      setTo("");
      setRenderTravelFields(nextCat.trim().toLowerCase() === "travel");
      setClaim("No");
      setClaimStatus("");
    }
    setErrors({});
  }, [open, initialExpense, defaultDate, categories, paymentMethods]);

  useEffect(() => {
    if (!renderTravelFields || !isTravelCategory || !shouldAnimateTravelRef.current) {
      return;
    }
    shouldAnimateTravelRef.current = false;
    return animateLiquidExpand(travelFieldsRef.current, {
      itemSelector: ".travel-route-field",
      duration: 0.4,
      stagger: 0.06,
    });
  }, [renderTravelFields, isTravelCategory]);

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    if (errors.category) {
      setErrors((prev) => ({ ...prev, category: undefined }));
    }
    const nextIsTravel = nextCategory.trim().toLowerCase() === "travel";
    if (nextIsTravel) {
      shouldAnimateTravelRef.current = true;
      if (renderTravelFields) {
        shouldAnimateTravelRef.current = false;
        animateLiquidExpand(travelFieldsRef.current, {
          itemSelector: ".travel-route-field",
          duration: 0.36,
          stagger: 0.05,
        });
      } else {
        setRenderTravelFields(true);
      }
    } else if (renderTravelFields) {
      shouldAnimateTravelRef.current = false;
      animateLiquidCollapse(
        travelFieldsRef.current,
        () => setRenderTravelFields(false),
        0.22,
      );
    }
  };

  const validate = (): ExpenseFormErrors => {
    const next: ExpenseFormErrors = {};
    if (!parseIsoDate(date)) {
      next.date = "Choose a valid date (YYYY-MM-DD).";
    }
    const parsedAmt = Number(amountStr);
    if (!amountStr.trim() || !Number.isFinite(parsedAmt) || parsedAmt === 0) {
      next.amount = "Enter a non-zero amount (use negative for a refund).";
    }
    if (!category.trim()) {
      next.category = "Select a category.";
    }
    if (!description.trim()) {
      next.description = "Enter a short description for this entry.";
    }
    return next;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validate();
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      window.requestAnimationFrame(() => {
        errorSummaryRef.current?.focus();
      });
      return;
    }

    const parsedAmt = roundCurrency(Number(amountStr));
    onSave(
      {
        date,
        category: category.trim(),
        description: description.trim(),
        paymentMethod: paymentMethod.trim() || "UPI",
        amount: parsedAmt,
        from: isTravelCategory ? from.trim() : "",
        to: isTravelCategory ? to.trim() : "",
        claim,
        claimStatus: claim === "Yes" ? claimStatus : "",
      },
      initialExpense?.id,
    );
    triggerSettingsHaptic(false);
    playSettingsLiquidSound(false);
    onOpenChange(false);
  };

  const toggleRefundSign = () => {
    const trimmed = amountStr.trim();
    if (!trimmed) {
      setAmountStr("-");
      return;
    }
    if (trimmed.startsWith("-")) {
      setAmountStr(trimmed.slice(1));
    } else {
      setAmountStr(`-${trimmed}`);
    }
  };

  const isNegative = amountStr.trim().startsWith("-") || Number(amountStr) < 0;
  const errorEntries = Object.entries(errors).filter(([, msg]) => Boolean(msg));

  const categoryOptions = Array.from(
    new Set([
      ...categories.map((c) => c.name),
      ...(category && !categories.some((c) => c.name === category) ? [category] : []),
    ]),
  );

  const methodOptions = Array.from(
    new Set([
      ...paymentMethods,
      ...(paymentMethod && !paymentMethods.includes(paymentMethod as TrackPaymentMethod)
        ? [paymentMethod]
        : []),
    ]),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        triggerSettingsHaptic(next);
        playSettingsLiquidSound(next);
        onOpenChange(next);
      }}
    >
      <DialogContent
        data-testid="track-expense-dialog"
        className="max-h-[90dvh] w-[min(94vw,34rem)] overflow-y-auto glass-scroll p-5 sm:p-6"
      >
        <DialogHeader className="border-b border-glass-edge pb-3 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <Receipt className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{initialExpense ? "Edit Expense" : "Log Expense"}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {initialExpense
              ? "Update this ledger entry. Dashboard, cash flow, and daily balance recalculate automatically."
              : "Add a transaction or refund. Use a negative amount for a refund."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-3.5">
          {errorEntries.length > 0 && (
            <div
              ref={errorSummaryRef}
              role="alert"
              tabIndex={-1}
              className="rounded-2xl border border-rose-500/40 bg-rose-500/12 p-3 text-xs text-rose-700 outline-none dark:text-rose-300"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Please fix {errorEntries.length} field{errorEntries.length > 1 ? "s" : ""}:</span>
              </div>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                {errorEntries.map(([field, msg]) => (
                  <li key={field}>{msg}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-date" className="mb-1 block text-xs font-medium text-muted-foreground">
                Date
              </label>
              <Input
                id="exp-date"
                type="date"
                value={date}
                aria-invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? "exp-date-error" : undefined}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
                }}
                className="glass-input h-10 rounded-xl border-glass-edge text-xs"
              />
              {errors.date && (
                <p id="exp-date-error" className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                  {errors.date}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="exp-amount" className="text-xs font-medium text-muted-foreground">
                  Amount ({currencySymbol})
                </label>
                <button
                  type="button"
                  onClick={toggleRefundSign}
                  className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                    isNegative
                      ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                      : "bg-foreground/10 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isNegative ? "Refund (-)" : "Mark Refund"}
                </button>
              </div>
              <Input
                id="exp-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={amountStr}
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={errors.amount ? "exp-amount-error" : "exp-amount-hint"}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val !== "" && val !== "-" && !/^-?\d*\.?\d*$/.test(val)) return;
                  setAmountStr(val);
                  if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
                }}
                className="glass-input h-10 rounded-xl border-glass-edge text-xs tabular-nums"
              />
              {errors.amount ? (
                <p id="exp-amount-error" className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                  {errors.amount}
                </p>
              ) : (
                <p id="exp-amount-hint" className="mt-1 text-[10px] text-muted-foreground">
                  Negative value logs a refund.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="exp-category-trigger" className="mb-1 block text-xs font-medium text-muted-foreground">
                Category
              </label>
              <Select value={category} onValueChange={handleCategoryChange}>
                <SelectTrigger
                  id="exp-category-trigger"
                  className="glass-input h-10 rounded-xl border-glass-edge text-xs"
                >
                  <SelectValue placeholder="Choose category" />
                </SelectTrigger>
                <SelectContent className="z-[100]">
                  {categoryOptions.map((cat) => (
                    <SelectItem key={cat} value={cat} className="rounded-xl text-xs">
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label htmlFor="exp-method-trigger" className="mb-1 block text-xs font-medium text-muted-foreground">
                Payment Method
              </label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger
                  id="exp-method-trigger"
                  className="glass-input h-10 rounded-xl border-glass-edge text-xs"
                >
                  <SelectValue placeholder="Method" />
                </SelectTrigger>
                <SelectContent className="z-[100]">
                  {methodOptions.map((method) => (
                    <SelectItem key={method} value={method} className="rounded-xl text-xs">
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <label htmlFor="exp-desc" className="mb-1 block text-xs font-medium text-muted-foreground">
              Description
            </label>
            <Input
              id="exp-desc"
              type="text"
              placeholder="What was this for?"
              value={description}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? "exp-desc-error" : undefined}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
              }}
              className="glass-input h-10 rounded-xl border-glass-edge text-xs"
            />
            {errors.description && (
              <p id="exp-desc-error" className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                {errors.description}
              </p>
            )}
          </div>

          {renderTravelFields && (
            <div
              ref={travelFieldsRef}
              data-testid="travel-destination-fields"
              className="rounded-2xl border border-glass-edge bg-glass/45 p-3"
            >
              <div className="travel-route-field mb-2.5 flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>Travel Route (From / To)</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="travel-route-field">
                  <label htmlFor="exp-from" className="mb-1 block text-xs font-medium text-muted-foreground">
                    From
                  </label>
                  <Input
                    id="exp-from"
                    type="text"
                    placeholder="Starting point"
                    value={from}
                    onChange={(e) => setFrom(e.target.value)}
                    className="glass-input h-10 rounded-xl border-glass-edge text-xs"
                  />
                </div>
                <div className="travel-route-field">
                  <label htmlFor="exp-to" className="mb-1 block text-xs font-medium text-muted-foreground">
                    To
                  </label>
                  <Input
                    id="exp-to"
                    type="text"
                    placeholder="Destination"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    className="glass-input h-10 rounded-xl border-glass-edge text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Company Claim Section */}
          <div className="rounded-2xl border border-glass-edge bg-glass/40 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-foreground">Company Claim</p>
                <p className="text-[11px] text-muted-foreground">
                  Track reimbursable expenses separately on Dashboard
                </p>
              </div>
              <Switch
                checked={claim === "Yes"}
                aria-label="Mark as company claim"
                onCheckedChange={(checked) => {
                  const nextClaim: ClaimFlag = checked ? "Yes" : "No";
                  setClaim(nextClaim);
                  if (!checked) {
                    setClaimStatus("");
                  } else if (!claimStatus) {
                    setClaimStatus("Applied");
                  }
                }}
              />
            </div>

            {claim === "Yes" && (
              <div className="mt-3 border-t border-glass-edge pt-2.5">
                <label htmlFor="exp-claim-status" className="mb-1 block text-xs font-medium text-muted-foreground">
                  Claim Status
                </label>
                <Select
                  value={claimStatus || "unset"}
                  onValueChange={(val) =>
                    setClaimStatus(val === "unset" ? "" : (val as ClaimStatus))
                  }
                >
                  <SelectTrigger
                    id="exp-claim-status"
                    className="glass-input h-9 rounded-xl border-glass-edge text-xs"
                  >
                    <SelectValue placeholder="Claim status" />
                  </SelectTrigger>
                  <SelectContent className="z-[100]">
                    <SelectItem value="Applied" className="rounded-xl text-xs">
                      Applied (waiting)
                    </SelectItem>
                    <SelectItem value="Approved" className="rounded-xl text-xs">
                      Approved
                    </SelectItem>
                    <SelectItem value="Rejected" className="rounded-xl text-xs">
                      Rejected
                    </SelectItem>
                    <SelectItem value="unset" className="rounded-xl text-xs">
                      Status not set
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 border-t border-glass-edge pt-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="glass settings-trigger-btn h-10 flex-1 rounded-full border border-glass-edge text-xs font-medium"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              data-testid="save-expense-btn"
              className="btn-ink settings-trigger-btn h-10 flex-1 rounded-full text-xs font-semibold"
            >
              {initialExpense ? "Save Changes" : "Save Expense"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ----------------------------------------------------------------------------
// Add / Edit Investment Modal
// ----------------------------------------------------------------------------
export interface InvestmentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialInvestment: TrackInvestment | null;
  defaultDate: string;
  viewYear: number;
  viewMonth: number;
  currencySymbol: string;
  onSave: (
    investment: Omit<TrackInvestment, "id" | "createdAt">,
    existingId?: string,
  ) => void;
}

export function InvestmentModal({
  open,
  onOpenChange,
  initialInvestment,
  defaultDate,
  viewYear,
  viewMonth,
  currencySymbol,
  onSave,
}: InvestmentModalProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Mutual Fund");
  const [amountStr, setAmountStr] = useState("");
  const [plan, setPlan] = useState<InvestmentPlan>("Monthly");
  const [startDate, setStartDate] = useState(defaultDate);
  const [autoPay, setAutoPay] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialInvestment) {
      setName(initialInvestment.name);
      setCategory(initialInvestment.category);
      setAmountStr(String(initialInvestment.amountPerPayment));
      setPlan(initialInvestment.plan);
      setStartDate(initialInvestment.startDate);
      setAutoPay(initialInvestment.autoPay);
    } else {
      setName("");
      setCategory("Mutual Fund");
      setAmountStr("");
      setPlan("Monthly");
      setStartDate(defaultDate);
      setAutoPay(true);
    }
    setErrorMsg(null);
  }, [open, initialInvestment, defaultDate]);

  const previewDates =
    parseIsoDate(startDate) && Number(amountStr) > 0
      ? getInvestmentDatesInMonth(
          {
            id: "preview",
            name: name || "Preview",
            category,
            amountPerPayment: Number(amountStr) || 0,
            plan,
            startDate,
            autoPay,
            createdAt: 0,
          },
          viewYear,
          viewMonth,
        )
      : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amountStr);
    if (!name.trim()) {
      setErrorMsg("Enter an investment name.");
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMsg("Enter a positive payment amount.");
      return;
    }
    if (!parseIsoDate(startDate)) {
      setErrorMsg("Select a valid start date.");
      return;
    }

    onSave(
      {
        name: name.trim(),
        category,
        amountPerPayment: roundCurrency(amt),
        plan,
        startDate,
        autoPay,
      },
      initialInvestment?.id,
    );
    triggerSettingsHaptic(false);
    playSettingsLiquidSound(false);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        triggerSettingsHaptic(next);
        playSettingsLiquidSound(next);
        onOpenChange(next);
      }}
    >
      <DialogContent
        data-testid="track-investment-modal"
        className="max-h-[90dvh] w-[min(94vw,30rem)] overflow-y-auto glass-scroll p-5 sm:p-6"
      >
        <DialogHeader className="border-b border-glass-edge pb-3 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <PiggyBank className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{initialInvestment ? "Edit Investment" : "Add Investment"}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Auto-pay investments automatically deduct from monthly salary on their scheduled day.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-3.5">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-500/12 p-3 text-xs text-rose-700 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="inv-name" className="mb-1 block text-xs font-medium text-muted-foreground">
              Investment Name
            </label>
            <Input
              id="inv-name"
              type="text"
              placeholder="e.g. HDFC Nifty 50 Index Fund"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrorMsg(null);
              }}
              className="glass-input h-10 rounded-xl border-glass-edge text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-cat" className="mb-1 block text-xs font-medium text-muted-foreground">
                Category
              </label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="inv-cat" className="glass-input h-10 rounded-xl border-glass-edge text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[100]">
                  {Array.from(
                    new Set([
                      ...DEFAULT_INVESTMENT_CATEGORIES,
                      ...(category ? [category] : []),
                    ]),
                  ).map((c) => (
                    <SelectItem key={c} value={c} className="rounded-xl text-xs">
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label htmlFor="inv-amount" className="mb-1 block text-xs font-medium text-muted-foreground">
                Amount per Payment ({currencySymbol})
              </label>
              <Input
                id="inv-amount"
                type="number"
                min="1"
                step="0.01"
                placeholder="1000"
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  setErrorMsg(null);
                }}
                className="glass-input h-10 rounded-xl border-glass-edge text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-plan" className="mb-1 block text-xs font-medium text-muted-foreground">
                Frequency Plan
              </label>
              <Select value={plan} onValueChange={(v) => setPlan(v as InvestmentPlan)}>
                <SelectTrigger id="inv-plan" className="glass-input h-10 rounded-xl border-glass-edge text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[100]">
                  {(["Monthly", "One time", "Weekly", "Quarterly", "Yearly"] as InvestmentPlan[]).map(
                    (p) => (
                      <SelectItem key={p} value={p} className="rounded-xl text-xs">
                        {p}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label htmlFor="inv-start" className="mb-1 block text-xs font-medium text-muted-foreground">
                Start Date
              </label>
              <Input
                id="inv-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setErrorMsg(null);
                }}
                className="glass-input h-10 rounded-xl border-glass-edge text-xs"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-glass-edge bg-glass/40 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-foreground">Auto-pay from Salary</p>
                <p className="text-[11px] text-muted-foreground">
                  {autoPay
                    ? `Deducts ${previewDates.length} time(s) (${formatCurrency(
                        previewDates.length * (Number(amountStr) || 0),
                        currencySymbol,
                      )}) in viewed month`
                    : `Tracked manually — ${currencySymbol}0 auto-deducted from cash flow`}
                </p>
              </div>
              <Switch
                checked={autoPay}
                aria-label="Auto-pay from salary"
                onCheckedChange={setAutoPay}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 border-t border-glass-edge pt-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="glass settings-trigger-btn h-10 flex-1 rounded-full border border-glass-edge text-xs font-medium"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              data-testid="save-investment-btn"
              className="btn-ink settings-trigger-btn h-10 flex-1 rounded-full text-xs font-semibold"
            >
              {initialInvestment ? "Save Changes" : "Add Investment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ----------------------------------------------------------------------------
// Day Detail Modal (from Daily Tab)
// ----------------------------------------------------------------------------
export function DayDetailModal({
  row,
  onClose,
  currencySymbol,
  onAddExpenseOnDate,
  onEditExpense,
}: {
  row: DailySpendingRow | null;
  onClose: () => void;
  currencySymbol: string;
  onAddExpenseOnDate: (dateIso: string) => void;
  onEditExpense: (expense: TrackExpense) => void;
}) {
  return (
    <Dialog
      open={Boolean(row)}
      onOpenChange={(next) => {
        if (!next) {
          triggerSettingsHaptic(false);
          playSettingsLiquidSound(false);
          onClose();
        }
      }}
    >
      <DialogContent className="max-h-[88dvh] w-[min(94vw,30rem)] overflow-y-auto glass-scroll p-5 sm:p-6">
        {row && (
          <>
            <DialogHeader className="border-b border-glass-edge pb-3 text-left">
              <DialogTitle className="flex items-center gap-2 text-base font-semibold">
                <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{formatReadableDate(row.date)}</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Daily breakdown and remaining salary balance
              </DialogDescription>
            </DialogHeader>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="glass rounded-2xl border border-glass-edge p-2.5">
                <p className="text-[10px] text-muted-foreground">Spent</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {formatCurrency(row.spent, currencySymbol)}
                </p>
              </div>
              <div className="glass rounded-2xl border border-glass-edge p-2.5">
                <p className="text-[10px] text-muted-foreground">Auto-Invested</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(row.invested, currencySymbol)}
                </p>
              </div>
              <div className="glass rounded-2xl border border-glass-edge p-2.5">
                <p className="text-[10px] text-muted-foreground">Cumulative</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {formatCurrency(row.cumulativeSpent, currencySymbol)}
                </p>
              </div>
              <div className="glass rounded-2xl border border-glass-edge p-2.5">
                <p className="text-[10px] text-muted-foreground">Balance Left</p>
                <p
                  className={`mt-0.5 text-sm font-semibold tabular-nums ${
                    row.balanceLeft < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-foreground"
                  }`}
                >
                  {formatCurrency(row.balanceLeft, currencySymbol)}
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-foreground">
                  Transactions ({row.transactions.length})
                </h4>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const targetDate = row.date;
                    onClose();
                    onAddExpenseOnDate(targetDate);
                  }}
                  className="btn-ink settings-trigger-btn h-8 gap-1 rounded-full px-3 text-[11px] font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Log on {row.date.slice(5)}</span>
                </Button>
              </div>

              {row.transactions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-glass-edge p-4 text-center text-xs text-muted-foreground">
                  No expenses logged on this date.
                </div>
              ) : (
                <div className="space-y-2">
                  {row.transactions.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditExpense(tx);
                      }}
                      className="glass settings-trigger-btn flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-glass-edge p-3 text-left"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {tx.description}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {tx.category} · {tx.paymentMethod}
                          {tx.claim === "Yes" ? ` · Claim: ${tx.claimStatus || "Not set"}` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-semibold tabular-nums ${
                          tx.amount < 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-foreground"
                        }`}
                      >
                        {formatCurrency(tx.amount, currencySymbol)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ----------------------------------------------------------------------------
// Confirmation Dialog (Delete / Reset / Clear)
// ----------------------------------------------------------------------------
export function TrackConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive = true,
  icon = "trash",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  icon?: "trash" | "reset";
  onConfirm: () => void;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        triggerSettingsHaptic(next);
        playSettingsLiquidSound(next);
        onOpenChange(next);
      }}
    >
      <AlertDialogContent className="w-[min(92vw,24rem)] p-5 text-center sm:p-6">
        <AlertDialogHeader className="items-center text-center">
          <div
            className={`mx-auto mb-1 flex h-11 w-11 items-center justify-center rounded-2xl ${
              destructive
                ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                : "bg-foreground/10 text-foreground"
            }`}
          >
            {icon === "reset" ? (
              <RotateCcw className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <AlertDialogTitle className="text-base font-semibold">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-muted-foreground">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-2 flex-row gap-2 sm:justify-center">
          <AlertDialogCancel className="glass settings-trigger-btn mt-0 h-9 flex-1 rounded-full border-glass-edge text-xs font-medium">
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className={`settings-trigger-btn h-9 flex-1 rounded-full text-xs font-semibold ${
              destructive
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                : "btn-ink"
            }`}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
