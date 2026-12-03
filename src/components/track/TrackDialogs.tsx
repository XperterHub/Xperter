import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createDefaultTrackState,
  createEmptyTrackState,
  exportTrackExpensesCsv,
  formatLocalDateIso,
  formatTrackMoney,
  INVESTMENT_CATEGORIES,
  INVESTMENT_PLANS,
  parseTrackCsvImport,
  resolveCategoryBudget,
  roundMoney,
  type BudgetMode,
  type ClaimStatus,
  type InvestmentPlan,
  type TrackCategory,
  type TrackExpense,
  type TrackInvestment,
  type TrackState,
} from "@/lib/track-store";

interface ExpenseFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialExpense: TrackExpense | null;
  categories: TrackCategory[];
  paymentMethods: string[];
  places: string[];
  currencySymbol: string;
  defaultDate?: string;
  onSave: (expense: TrackExpense, newPlaces: string[]) => void;
}

export function ExpenseFormDialog({
  open,
  onOpenChange,
  initialExpense,
  categories,
  paymentMethods,
  places,
  currencySymbol,
  defaultDate,
  onSave,
}: ExpenseFormDialogProps) {
  const [date, setDate] = useState(defaultDate || formatLocalDateIso(new Date()));
  const [category, setCategory] = useState(categories[0]?.name || "Food & Dining");
  const [paymentMethod, setPaymentMethod] = useState(paymentMethods[1] || paymentMethods[0] || "UPI");
  const [description, setDescription] = useState("");
  const [isRefund, setIsRefund] = useState(false);
  const [amountInput, setAmountInput] = useState("");
  const [fromPlace, setFromPlace] = useState("");
  const [toPlace, setToPlace] = useState("");
  const [showRoute, setShowRoute] = useState(false);
  const [claim, setClaim] = useState(false);
  const [claimStatus, setClaimStatus] = useState<ClaimStatus>("Applied");

  useEffect(() => {
    if (!open) return;
    if (initialExpense) {
      setDate(initialExpense.date);
      setCategory(initialExpense.category);
      setPaymentMethod(initialExpense.paymentMethod);
      setDescription(initialExpense.description);
      setIsRefund(initialExpense.amount < 0);
      setAmountInput(String(Math.abs(initialExpense.amount)));
      setFromPlace(initialExpense.from || "");
      setToPlace(initialExpense.to || "");
      setShowRoute(Boolean(initialExpense.from || initialExpense.to || initialExpense.category === "Travel"));
      setClaim(initialExpense.claim);
      setClaimStatus(initialExpense.claimStatus || "Applied");
    } else {
      setDate(defaultDate || formatLocalDateIso(new Date()));
      setCategory(categories[0]?.name || "Food & Dining");
      setPaymentMethod(paymentMethods.includes("UPI") ? "UPI" : paymentMethods[0] || "Cash");
      setDescription("");
      setIsRefund(false);
      setAmountInput("");
      setFromPlace("");
      setToPlace("");
      setShowRoute(false);
      setClaim(false);
      setClaimStatus("Applied");
    }
  }, [open, initialExpense, categories, paymentMethods, defaultDate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountInput);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      toast.error("Enter a valid positive amount");
      return;
    }
    const signedAmount = roundMoney(isRefund ? -Math.abs(numeric) : Math.abs(numeric));
    const trimmedDesc = description.trim() || category;
    const trimmedFrom = fromPlace.trim();
    const trimmedTo = toPlace.trim();

    const record: TrackExpense = {
      id: initialExpense?.id || `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date,
      category,
      description: trimmedDesc,
      paymentMethod,
      amount: signedAmount,
      claim,
      claimStatus: claim ? claimStatus : "",
      ...(trimmedFrom ? { from: trimmedFrom } : {}),
      ...(trimmedTo ? { to: trimmedTo } : {}),
    };

    const discoveredPlaces: string[] = [];
    if (trimmedFrom && !places.includes(trimmedFrom)) discoveredPlaces.push(trimmedFrom);
    if (trimmedTo && !places.includes(trimmedTo) && trimmedTo !== trimmedFrom) {
      discoveredPlaces.push(trimmedTo);
    }

    onSave(record, discoveredPlaces);
    onOpenChange(false);
  };

  const applyQuickPlace = (place: string) => {
    if (!fromPlace.trim()) {
      setFromPlace(place);
    } else if (!toPlace.trim() && fromPlace.trim() !== place) {
      setToPlace(place);
    } else {
      setFromPlace(place);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="workspace-nav-overlay fixed inset-0 z-[85]" />
        <Dialog.Content
          data-testid="track-expense-dialog"
          className="settings-popover glass fixed left-1/2 top-1/2 z-[90] max-h-[88dvh] w-[min(92vw,32rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[1.75rem] border border-glass-edge p-5 text-foreground shadow-2xl outline-none sm:p-6"
        >
          <div className="flex items-start justify-between gap-3 border-b border-glass-edge pb-3.5">
            <div>
              <Dialog.Title className="text-base font-semibold tracking-tight">
                {initialExpense ? "Edit Expense" : "Log Expense"}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[11px] text-muted-foreground">
                Record spending, refund, or claimable trip
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="cursor-pointer rounded-full p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {/* Expense vs Refund toggle & Date */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="glass-input h-10 w-full rounded-xl px-3 text-xs outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Amount ({currencySymbol})
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsRefund((r) => !r)}
                    title="Toggle expense or refund"
                    className={`liquid-press h-10 shrink-0 cursor-pointer rounded-xl border px-2.5 text-[11px] font-semibold ${
                      isRefund
                        ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "border-glass-edge bg-glass/60 text-muted-foreground"
                    }`}
                  >
                    {isRefund ? "Refund -" : "Spend +"}
                  </button>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="0.00"
                    required
                    autoFocus
                    className="glass-input h-10 min-w-0 flex-1 rounded-xl px-3 text-xs tabular-nums outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Category & Payment Method */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Category
                </label>
                <Select
                  value={category}
                  onValueChange={(val) => {
                    setCategory(val);
                    if (val === "Travel") setShowRoute(true);
                  }}
                >
                  <SelectTrigger className="glass-input h-10 rounded-xl border-glass-edge text-xs">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent className="z-[110]">
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.name} className="text-xs">
                        {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Payment Method
                </label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className="glass-input h-10 rounded-xl border-glass-edge text-xs">
                    <SelectValue placeholder="Payment Method" />
                  </SelectTrigger>
                  <SelectContent className="z-[110]">
                    {paymentMethods.map((m) => (
                      <SelectItem key={m} value={m} className="text-xs">
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What was this for?"
                required
                className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
              />
            </div>

            {/* Route (From / To) Toggle & Fields */}
            <div className="rounded-2xl border border-glass-edge bg-glass/30 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">
                  Route / Locations (Optional)
                </span>
                <button
                  type="button"
                  onClick={() => setShowRoute((s) => !s)}
                  className="cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-foreground"
                >
                  {showRoute ? "Hide" : "+ Add From / To"}
                </button>
              </div>

              {showRoute && (
                <div className="mt-2.5 space-y-2.5">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={fromPlace}
                      onChange={(e) => setFromPlace(e.target.value)}
                      placeholder="From"
                      className="glass-input h-9 w-full rounded-xl px-3 text-xs outline-none"
                    />
                    <input
                      type="text"
                      value={toPlace}
                      onChange={(e) => setToPlace(e.target.value)}
                      placeholder="To"
                      className="glass-input h-9 w-full rounded-xl px-3 text-xs outline-none"
                    />
                  </div>
                  {places.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {places.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => applyQuickPlace(p)}
                          className="glass liquid-press cursor-pointer rounded-full border border-glass-edge px-2.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground"
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Company Claim Switch & Status */}
            <div className="space-y-2.5 rounded-2xl border border-glass-edge bg-glass/30 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-foreground">Company Claim</span>
                  <p className="text-[10px] text-muted-foreground">
                    Mark for reimbursement tracking
                  </p>
                </div>
                <Switch
                  checked={claim}
                  onCheckedChange={setClaim}
                  aria-label="Company claimable"
                />
              </div>

              {claim && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(
                    [
                      { value: "Applied", label: "Applied" },
                      { value: "Approved", label: "Approved" },
                      { value: "Rejected", label: "Rejected" },
                      { value: "", label: "Not set" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setClaimStatus(opt.value)}
                      className={`liquid-press cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition-all ${
                        claimStatus === opt.value
                          ? "btn-ink shadow-xs"
                          : "border border-glass-edge bg-glass/60 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="glass h-10 flex-1 cursor-pointer rounded-full border border-glass-edge text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-ink liquid-press h-10 flex-1 cursor-pointer rounded-full text-xs font-semibold shadow-sm"
              >
                {initialExpense ? "Update Expense" : "Save Expense"}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface InvestmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialInvestment: TrackInvestment | null;
  currencySymbol: string;
  onSave: (inv: TrackInvestment) => void;
}

export function InvestmentFormDialog({
  open,
  onOpenChange,
  initialInvestment,
  currencySymbol,
  onSave,
}: InvestmentFormDialogProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Mutual Fund");
  const [amountInput, setAmountInput] = useState("");
  const [plan, setPlan] = useState<InvestmentPlan>("Monthly");
  const [startDate, setStartDate] = useState(formatLocalDateIso(new Date()));
  const [autoPay, setAutoPay] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (initialInvestment) {
      setName(initialInvestment.name);
      setCategory(initialInvestment.category);
      setAmountInput(String(initialInvestment.amountPerPayment));
      setPlan(initialInvestment.plan);
      setStartDate(initialInvestment.startDate || formatLocalDateIso(new Date()));
      setAutoPay(initialInvestment.autoPay);
    } else {
      setName("");
      setCategory("Mutual Fund");
      setAmountInput("");
      setPlan("Monthly");
      setStartDate(formatLocalDateIso(new Date()));
      setAutoPay(true);
    }
  }, [open, initialInvestment]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amountInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Enter a valid investment amount");
      return;
    }
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Enter investment name");
      return;
    }

    onSave({
      id:
        initialInvestment?.id ||
        `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      category,
      amountPerPayment: roundMoney(amt),
      plan,
      startDate,
      autoPay,
    });
    onOpenChange(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="workspace-nav-overlay fixed inset-0 z-[85]" />
        <Dialog.Content
          data-testid="track-investment-dialog"
          className="settings-popover glass fixed left-1/2 top-1/2 z-[90] max-h-[88dvh] w-[min(92vw,30rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[1.75rem] border border-glass-edge p-5 text-foreground shadow-2xl outline-none sm:p-6"
        >
          <div className="flex items-start justify-between gap-3 border-b border-glass-edge pb-3.5">
            <div>
              <Dialog.Title className="text-base font-semibold tracking-tight">
                {initialInvestment ? "Edit Investment" : "Add Investment"}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 text-[11px] text-muted-foreground">
                Schedule SIPs or one-time holdings
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="cursor-pointer rounded-full p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Investment Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. HDFC Nifty 50 Index Fund"
                required
                autoFocus
                className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Asset Category
                </label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="glass-input h-10 rounded-xl border-glass-edge text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[110]">
                    {INVESTMENT_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} className="text-xs">
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Amount ({currencySymbol})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="1000"
                  required
                  className="glass-input h-10 w-full rounded-xl px-3 text-xs tabular-nums outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Frequency
                </label>
                <Select value={plan} onValueChange={(v) => setPlan(v as InvestmentPlan)}>
                  <SelectTrigger className="glass-input h-10 rounded-xl border-glass-edge text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[110]">
                    {INVESTMENT_PLANS.map((p) => (
                      <SelectItem key={p} value={p} className="text-xs">
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required={autoPay}
                  className="glass-input h-10 w-full rounded-xl px-3 text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-glass-edge bg-glass/30 p-3">
              <div>
                <span className="text-xs font-medium text-foreground">Auto-pay Deduction</span>
                <p className="text-[10px] text-muted-foreground">
                  Automatically deducts from monthly cash flow
                </p>
              </div>
              <Switch
                checked={autoPay}
                onCheckedChange={setAutoPay}
                aria-label="Enable auto-pay deduction"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="glass h-10 flex-1 cursor-pointer rounded-full border border-glass-edge text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-ink liquid-press h-10 flex-1 cursor-pointer rounded-full text-xs font-semibold shadow-sm"
              >
                {initialInvestment ? "Update" : "Add Investment"}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

interface TrackSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSection?: "income" | "budgets" | "lists" | "data";
  state: TrackState;
  onUpdateState: (next: TrackState) => void;
}

export function TrackSetupDialog({
  open,
  onOpenChange,
  initialSection = "income",
  state,
  onUpdateState,
}: TrackSetupDialogProps) {
  const [section, setSection] = useState<"income" | "budgets" | "lists" | "data">(initialSection);
  const [salaryInput, setSalaryInput] = useState(String(state.config.monthlySalary));
  const [currency, setCurrency] = useState(state.config.currencySymbol);
  const [thresholdPct, setThresholdPct] = useState(
    String(Math.round(state.config.warningThreshold * 100)),
  );
  const [categories, setCategories] = useState<TrackCategory[]>(state.config.categories);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newMethod, setNewMethod] = useState("");
  const [newPlace, setNewPlace] = useState("");
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSection(initialSection);
    setSalaryInput(String(state.config.monthlySalary));
    setCurrency(state.config.currencySymbol);
    setThresholdPct(String(Math.round(state.config.warningThreshold * 100)));
    setCategories(state.config.categories.map((c) => ({ ...c })));
  }, [open, initialSection, state]);

  const parsedSalary = Math.max(0, Number(salaryInput) || 0);

  const commitGeneralAndBudgets = (e: React.FormEvent) => {
    e.preventDefault();
    const threshold = Math.min(1, Math.max(0.1, (Number(thresholdPct) || 80) / 100));
    onUpdateState({
      ...state,
      config: {
        ...state.config,
        monthlySalary: roundMoney(parsedSalary),
        currencySymbol: currency,
        warningThreshold: threshold,
        categories,
      },
    });
    toast.success("Track settings saved");
    onOpenChange(false);
  };

  const handleApplyPercentPresets = () => {
    setCategories((prev) =>
      prev.map((c) => ({
        ...c,
        budgetMode: c.salaryPercent > 0 ? "percentSalary" : "none",
      })),
    );
    toast.success("Enabled % of salary budgets (save to apply)");
  };

  const handleClearAllBudgets = () => {
    setCategories((prev) => prev.map((c) => ({ ...c, budgetMode: "none" })));
  };

  const handleAddCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      toast.error("Category already exists");
      return;
    }
    setCategories((prev) => [
      ...prev,
      {
        id: `cat_${Date.now()}`,
        name: trimmed,
        budgetMode: "none",
        fixedBudget: 0,
        salaryPercent: 0.05,
      },
    ]);
    setNewCategoryName("");
  };

  const handleAddMethod = () => {
    const trimmed = newMethod.trim();
    if (!trimmed) return;
    if (state.config.paymentMethods.includes(trimmed)) {
      toast.error("Method already exists");
      return;
    }
    onUpdateState({
      ...state,
      config: {
        ...state.config,
        paymentMethods: [...state.config.paymentMethods, trimmed],
      },
    });
    setNewMethod("");
    toast.success(`Added ${trimmed}`);
  };

  const handleRemoveMethod = (method: string) => {
    if (state.config.paymentMethods.length <= 1) return;
    onUpdateState({
      ...state,
      config: {
        ...state.config,
        paymentMethods: state.config.paymentMethods.filter((m) => m !== method),
      },
    });
  };

  const handleAddPlace = () => {
    const trimmed = newPlace.trim();
    if (!trimmed) return;
    if (state.config.places.includes(trimmed)) return;
    onUpdateState({
      ...state,
      config: {
        ...state.config,
        places: [...state.config.places, trimmed],
      },
    });
    setNewPlace("");
  };

  const handleRemovePlace = (place: string) => {
    onUpdateState({
      ...state,
      config: {
        ...state.config,
        places: state.config.places.filter((p) => p !== place),
      },
    });
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = parseTrackCsvImport(text, state);
      onUpdateState(res.nextState);
      toast.success(
        `Imported ${res.expensesAdded} expenses & ${res.investmentsAdded} investments`,
      );
      onOpenChange(false);
    } catch {
      toast.error("Could not parse CSV file");
    } finally {
      if (csvInputRef.current) csvInputRef.current.value = "";
    }
  };

  const handleExportCsv = () => {
    if (typeof document === "undefined") return;
    const csv = exportTrackExpensesCsv(state.expenses);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = typeof URL.createObjectURL === "function" ? URL.createObjectURL(blob) : "";
    if (!url) return;
    const link = document.createElement("a");
    link.href = url;
    link.download = `xperter_track_expenses_${formatLocalDateIso(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(url);
    toast.success("Exported expenses CSV");
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="workspace-nav-overlay fixed inset-0 z-[85]" />
        <Dialog.Content
          data-testid="track-setup-dialog"
          className="settings-popover glass fixed left-1/2 top-1/2 z-[90] flex max-h-[88dvh] w-[min(94vw,38rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[1.75rem] border border-glass-edge p-5 text-foreground shadow-2xl outline-none sm:p-6"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-glass-edge pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="bg-pearl flex h-9 w-9 items-center justify-center rounded-xl border border-glass-edge">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
              </div>
              <div>
                <Dialog.Title className="text-base font-semibold tracking-tight">
                  Track Setup
                </Dialog.Title>
                <Dialog.Description className="text-[11px] text-muted-foreground">
                  Income, category budgets, payment options &amp; CSV data
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="cursor-pointer rounded-full p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Section Switcher */}
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {(
              [
                { id: "income", label: "Income & Alerts" },
                { id: "budgets", label: "Budgets" },
                { id: "lists", label: "Methods & Places" },
                { id: "data", label: "CSV & Data" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`liquid-press cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  section === tab.id
                    ? "btn-ink shadow-xs"
                    : "border border-glass-edge bg-glass/50 text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Scrollable Body */}
          <div className="glass-scroll mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
            {section === "income" && (
              <form id="track-general-form" onSubmit={commitGeneralAndBudgets} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">
                      Monthly Take-Home Salary
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={salaryInput}
                      onChange={(e) => setSalaryInput(e.target.value)}
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs tabular-nums outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">
                      Annual Take-Home
                    </label>
                    <div className="glass flex h-10 items-center rounded-xl border border-glass-edge px-3.5 text-xs font-semibold tabular-nums text-foreground">
                      {formatTrackMoney(parsedSalary * 12, currency)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">
                      Currency Symbol
                    </label>
                    <div className="flex gap-1.5">
                      {["₹", "$", "€", "£"].map((sym) => (
                        <button
                          key={sym}
                          type="button"
                          onClick={() => setCurrency(sym)}
                          className={`liquid-press h-10 flex-1 cursor-pointer rounded-xl border text-xs font-semibold ${
                            currency === sym
                              ? "btn-ink border-transparent"
                              : "border-glass-edge bg-glass/50 text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {sym}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted-foreground">
                      Warning Threshold (% of budget)
                    </label>
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={thresholdPct}
                      onChange={(e) => setThresholdPct(e.target.value)}
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs tabular-nums outline-none"
                    />
                  </div>
                </div>
              </form>
            )}

            {section === "budgets" && (
              <form id="track-general-form" onSubmit={commitGeneralAndBudgets} className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-glass-edge bg-glass/40 p-3">
                  <div className="text-xs">
                    <span className="font-semibold text-foreground">
                      Total Monthly Budget:{" "}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-foreground">
                      {formatTrackMoney(
                        categories.reduce(
                          (acc, c) => acc + resolveCategoryBudget(c, parsedSalary),
                          0,
                        ),
                        currency,
                      )}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={handleApplyPercentPresets}
                      className="btn-ink liquid-press inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Use % of Salary</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAllBudgets}
                      className="glass liquid-press cursor-pointer rounded-full border border-glass-edge px-3 py-1 text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {categories.map((cat) => {
                    const computed = resolveCategoryBudget(cat, parsedSalary);
                    return (
                      <div
                        key={cat.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-glass-edge bg-glass/35 px-3 py-2 text-xs"
                      >
                        <span className="min-w-[8.5rem] flex-1 font-medium text-foreground">
                          {cat.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Select
                            value={cat.budgetMode}
                            onValueChange={(val) => {
                              const nextMode = val as BudgetMode;
                              setCategories((prev) =>
                                prev.map((item) =>
                                  item.id === cat.id ? { ...item, budgetMode: nextMode } : item,
                                ),
                              );
                            }}
                          >
                            <SelectTrigger
                              aria-label={`${cat.name} budget mode`}
                              className="glass-input h-8 w-[6.75rem] rounded-lg border-glass-edge px-2 text-[11px]"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="z-[110]">
                              <SelectItem value="none" className="text-xs">
                                No budget
                              </SelectItem>
                              <SelectItem value="percentSalary" className="text-xs">
                                % Salary
                              </SelectItem>
                              <SelectItem value="fixed" className="text-xs">
                                Fixed {currency}
                              </SelectItem>
                            </SelectContent>
                          </Select>

                          {cat.budgetMode === "percentSalary" && (
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              value={roundMoney(cat.salaryPercent * 100)}
                              onChange={(e) => {
                                const pct = Math.max(0, Number(e.target.value) || 0) / 100;
                                setCategories((prev) =>
                                  prev.map((item) =>
                                    item.id === cat.id ? { ...item, salaryPercent: pct } : item,
                                  ),
                                );
                              }}
                              className="glass-input h-8 w-16 rounded-lg px-2 text-right text-[11px] tabular-nums outline-none"
                            />
                          )}

                          {cat.budgetMode === "fixed" && (
                            <input
                              type="number"
                              min="0"
                              step="50"
                              value={cat.fixedBudget}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setCategories((prev) =>
                                  prev.map((item) =>
                                    item.id === cat.id ? { ...item, fixedBudget: val } : item,
                                  ),
                                );
                              }}
                              className="glass-input h-8 w-20 rounded-lg px-2 text-right text-[11px] tabular-nums outline-none"
                            />
                          )}

                          <span className="w-20 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                            {cat.budgetMode === "none"
                              ? "—"
                              : formatTrackMoney(computed, currency)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="New category name"
                    className="glass-input h-9 flex-1 rounded-xl px-3 text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddCategory}
                    className="glass liquid-press inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-glass-edge px-3.5 text-xs font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </form>
            )}

            {section === "lists" && (
              <div className="space-y-4">
                <div className="space-y-2 rounded-2xl border border-glass-edge bg-glass/35 p-3.5">
                  <span className="block text-xs font-semibold text-foreground">
                    Payment Methods
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {state.config.paymentMethods.map((m) => (
                      <span
                        key={m}
                        className="inline-flex items-center gap-1.5 rounded-full border border-glass-edge bg-glass px-3 py-1 text-xs"
                      >
                        <span>{m}</span>
                        {state.config.paymentMethods.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMethod(m)}
                            aria-label={`Remove ${m}`}
                            className="cursor-pointer text-muted-foreground hover:text-destructive"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={newMethod}
                      onChange={(e) => setNewMethod(e.target.value)}
                      placeholder="Add payment method"
                      className="glass-input h-9 flex-1 rounded-xl px-3 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddMethod}
                      className="glass liquid-press h-9 cursor-pointer rounded-xl border border-glass-edge px-3.5 text-xs font-medium"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="space-y-2 rounded-2xl border border-glass-edge bg-glass/35 p-3.5">
                  <span className="block text-xs font-semibold text-foreground">
                    Saved Places (From / To)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {state.config.places.map((p) => (
                      <span
                        key={p}
                        className="inline-flex items-center gap-1.5 rounded-full border border-glass-edge bg-glass px-3 py-1 text-xs"
                      >
                        <span className="max-w-[14rem] truncate">{p}</span>
                        <button
                          type="button"
                          onClick={() => handleRemovePlace(p)}
                          aria-label={`Remove ${p}`}
                          className="cursor-pointer text-muted-foreground hover:text-destructive"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={newPlace}
                      onChange={(e) => setNewPlace(e.target.value)}
                      placeholder="Add frequent place or stop"
                      className="glass-input h-9 flex-1 rounded-xl px-3 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddPlace}
                      className="glass liquid-press h-9 cursor-pointer rounded-xl border border-glass-edge px-3.5 text-xs font-medium"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            )}

            {section === "data" && (
              <div className="space-y-3">
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleImportCsvFile}
                  className="hidden"
                />
                <div className="rounded-2xl border border-glass-edge bg-glass/35 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <FileSpreadsheet className="h-4 w-4 text-primary" />
                    <span>Import / Export Excel CSV</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Supports both your exported Daily Expense Tracker CSV sheet and plain Expense Log CSVs.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => csvInputRef.current?.click()}
                      className="btn-ink liquid-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Import CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="glass liquid-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-glass-edge px-4 text-xs font-medium"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export Expenses</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 rounded-2xl border border-glass-edge bg-glass/35 p-4">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateState(createDefaultTrackState());
                      toast.success("Restored sample sheet data");
                      onOpenChange(false);
                    }}
                    className="glass liquid-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-glass-edge px-4 text-xs font-medium"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Restore Sheet Data</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateState(createEmptyTrackState());
                      toast.success("Cleared expenses & investments");
                      onOpenChange(false);
                    }}
                    className="liquid-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-destructive/15 px-4 text-xs font-medium text-destructive hover:bg-destructive/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear All Entries</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="mt-4 flex items-center justify-end gap-2 border-t border-glass-edge pt-3.5">
            {section === "income" || section === "budgets" ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="glass h-9 cursor-pointer rounded-full border border-glass-edge px-4 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="track-general-form"
                  className="btn-ink liquid-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-5 text-xs font-semibold"
                >
                  <span>Save Changes</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="btn-ink liquid-press h-9 cursor-pointer rounded-full px-5 text-xs font-semibold"
              >
                Done
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
