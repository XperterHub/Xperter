import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CloudCheck,
  FileSpreadsheet,
  Loader2,
  MapPin,
  PiggyBank,
  Plus,
  Receipt,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  animateLiquidCollapse,
  animateLiquidExpand,
  animateLiquidModeSwap,
  animateLiquidPill,
} from "./track-motion";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
import {
  connectTrackGoogleDrive,
  getTrackDriveStatus,
  parseReceiptFiles,
  type ParsedReceiptDraft,
} from "@/lib/track-receipts";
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
// Shared Company Claim Toggle Card (Reused identically in Manual & Auto modes)
// ----------------------------------------------------------------------------
function CompanyClaimCard({
  claim,
  claimStatus,
  switchAriaLabel,
  switchTestId,
  selectId,
  onClaimChange,
  onStatusChange,
}: {
  claim: ClaimFlag;
  claimStatus: ClaimStatus;
  switchAriaLabel: string;
  switchTestId?: string;
  selectId: string;
  onClaimChange: (checked: boolean) => void;
  onStatusChange: (status: ClaimStatus) => void;
}) {
  const statusWrapRef = useRef<HTMLDivElement>(null);
  const shouldAnimateStatusRef = useRef(false);
  const [renderStatus, setRenderStatus] = useState(claim === "Yes");

  useIsomorphicLayoutEffect(() => {
    if (claim === "Yes") {
      setRenderStatus(true);
    } else if (renderStatus) {
      shouldAnimateStatusRef.current = false;
      animateLiquidCollapse(statusWrapRef.current, () => setRenderStatus(false), 0.16);
    }
  }, [claim, renderStatus]);

  useEffect(() => {
    if (!renderStatus || claim !== "Yes" || !shouldAnimateStatusRef.current) return;
    shouldAnimateStatusRef.current = false;
    return animateLiquidExpand(statusWrapRef.current, { duration: 0.32 });
  }, [renderStatus, claim]);

  return (
    <div className="modal-flow-row frost-panel rounded-2xl border border-glass-edge p-3.5 transition-colors">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-foreground">Company Claim</p>
        <Switch
          data-testid={switchTestId}
          checked={claim === "Yes"}
          aria-label={switchAriaLabel}
          onCheckedChange={(checked) => {
            shouldAnimateStatusRef.current = checked;
            onClaimChange(checked);
          }}
        />
      </div>

      {renderStatus && (
        <div ref={statusWrapRef} className="mt-3 border-t border-glass-edge pt-2.5">
          <label
            htmlFor={selectId}
            className="mb-1 block text-xs font-medium text-muted-foreground"
          >
            Claim Status
          </label>
          <Select
            value={claimStatus || "unset"}
            onValueChange={(val) =>
              onStatusChange(val === "unset" ? "" : (val as ClaimStatus))
            }
          >
            <SelectTrigger
              id={selectId}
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
  );
}

// ----------------------------------------------------------------------------
// Add / Edit Expense Modal (Manual + Auto Single/Bulk Receipt Upload)
// ----------------------------------------------------------------------------
export interface AutoBatchExpenseItem {
  expense: Omit<TrackExpense, "id" | "createdAt">;
  file?: File;
}

export interface ExpenseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialExpense: TrackExpense | null;
  defaultDate: string;
  categories: TrackCategoryConfig[];
  paymentMethods: TrackPaymentMethod[];
  currencySymbol: string;
  onSave: (expense: Omit<TrackExpense, "id" | "createdAt">, existingId?: string) => void;
  onSaveAutoBatch?: (items: AutoBatchExpenseItem[]) => Promise<void> | void;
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
  onSaveAutoBatch,
}: ExpenseModalProps) {
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const travelFieldsRef = useRef<HTMLDivElement>(null);
  const shouldAnimateTravelRef = useRef(false);
  const modePanelRef = useRef<HTMLDivElement>(null);
  const modePillRef = useRef<HTMLDivElement>(null);
  const prevModeHeightRef = useRef<number | null>(null);
  const modeDirectionRef = useRef<number>(1);
  const hasSwitchedModeRef = useRef(false);
  const autoQueueRef = useRef<HTMLDivElement>(null);
  const singleFileInputRef = useRef<HTMLInputElement>(null);

  const [entryMode, setEntryMode] = useState<"manual" | "auto">("manual");

  // Manual state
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

  // Auto receipt & Drive state
  const [autoDrafts, setAutoDrafts] = useState<ParsedReceiptDraft[]>([]);
  const [autoClaim, setAutoClaim] = useState<ClaimFlag>("No");
  const [autoClaimStatus, setAutoClaimStatus] = useState<ClaimStatus>("Applied");
  const [parsingReceipts, setParsingReceipts] = useState(false);
  const [submittingAuto, setSubmittingAuto] = useState(false);
  const [autoError, setAutoError] = useState<string | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [driveStatus, setDriveStatus] = useState(() => getTrackDriveStatus());
  const [connectingDrive, setConnectingDrive] = useState(false);

  const isTravelCategory = category.trim().toLowerCase() === "travel";

  useEffect(() => {
    if (!open) return;
    shouldAnimateTravelRef.current = false;
    hasSwitchedModeRef.current = false;
    prevModeHeightRef.current = null;
    setEntryMode("manual");
    setAutoDrafts([]);
    setAutoClaim("No");
    setAutoClaimStatus("Applied");
    setAutoError(null);
    setParsingReceipts(false);
    setSubmittingAuto(false);
    setIsDraggingFiles(false);
    setDriveStatus(getTrackDriveStatus());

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

  useIsomorphicLayoutEffect(() => {
    if (!open) return;
    return animateLiquidPill(modePillRef.current, entryMode === "auto" ? 1 : 0, !hasSwitchedModeRef.current);
  }, [open, entryMode]);

  useIsomorphicLayoutEffect(() => {
    if (!open || !hasSwitchedModeRef.current) return;
    hasSwitchedModeRef.current = false;
    return animateLiquidModeSwap(modePanelRef.current, {
      prevHeight: prevModeHeightRef.current,
      direction: modeDirectionRef.current,
      stageSelector: ".modal-mode-stage",
      itemSelector: ".modal-flow-row",
      duration: 0.42,
    });
  }, [entryMode, open]);

  const handleModeSwitch = (nextMode: "manual" | "auto") => {
    if (nextMode === entryMode) return;
    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);
    prevModeHeightRef.current = modePanelRef.current?.offsetHeight ?? null;
    modeDirectionRef.current = nextMode === "auto" ? 1 : -1;
    hasSwitchedModeRef.current = true;
    setEntryMode(nextMode);
    setDriveStatus(getTrackDriveStatus());
  };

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
        0.16,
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

  const handleSubmitManual = (e: React.FormEvent) => {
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

  const handleConnectDrive = async () => {
    setConnectingDrive(true);
    setAutoError(null);
    try {
      const res = await connectTrackGoogleDrive();
      setDriveStatus({ connected: true, email: res.email || null });
      triggerSettingsHaptic(true);
      playSettingsLiquidSound(true);
    } catch (err) {
      setAutoError(err instanceof Error ? err.message : "Could not connect Google Drive.");
    } finally {
      setConnectingDrive(false);
    }
  };

  const buildBatchItems = (drafts: ParsedReceiptDraft[]): AutoBatchExpenseItem[] =>
    drafts.map((d) => {
      const isTravel = d.category.trim().toLowerCase() === "travel";
      return {
        expense: {
          date: parseIsoDate(d.date) ? d.date : defaultDate,
          category: d.category.trim() || "Other",
          description: d.description.trim() || d.fileName || "Receipt Expense",
          paymentMethod: d.paymentMethod || "UPI",
          amount: roundCurrency(Number(d.amount) || 0),
          from: isTravel ? d.from.trim() : "",
          to: isTravel ? d.to.trim() : "",
          claim: d.claim,
          claimStatus: d.claim === "Yes" ? d.claimStatus : "",
          ...(d.fileName ? { receiptFileName: d.fileName } : {}),
        },
        ...(d.file ? { file: d.file } : {}),
      };
    });

  const submitAutoDraftsList = async (draftsToSave: ParsedReceiptDraft[]) => {
    if (draftsToSave.length === 0) {
      setAutoError("Upload at least one receipt file to auto-log.");
      return;
    }
    const invalidItem = draftsToSave.find(
      (d) => !parseIsoDate(d.date) || !Number.isFinite(d.amount) || d.amount === 0 || !d.description.trim(),
    );
    if (invalidItem) {
      setAutoError(
        `Check "${invalidItem.description || invalidItem.fileName}": non-zero amount, date, and description are required.`,
      );
      return;
    }

    setAutoError(null);
    setSubmittingAuto(true);
    try {
      const batch = buildBatchItems(draftsToSave);
      if (onSaveAutoBatch) {
        await onSaveAutoBatch(batch);
      } else {
        for (const item of batch) {
          onSave(item.expense);
        }
      }
      triggerSettingsHaptic(false);
      playSettingsLiquidSound(false);
      onOpenChange(false);
    } catch (err) {
      setAutoError(err instanceof Error ? err.message : "Failed to save receipts.");
    } finally {
      setSubmittingAuto(false);
    }
  };

  const handleReceiptFilesSelected = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setAutoError(null);
    setParsingReceipts(true);
    try {
      const catNames = categories.map((c) => c.name);
      const parsed = await parseReceiptFiles(files, defaultDate, catNames);
      const stamped = parsed.map((d) => ({
        ...d,
        claim: autoClaim === "Yes" ? ("Yes" as const) : d.claim,
        claimStatus: autoClaim === "Yes" ? autoClaimStatus : d.claimStatus,
      }));

      setAutoDrafts((prev) => [...prev, ...stamped]);
      triggerSettingsHaptic(true);
      playSettingsLiquidSound(true);
      window.requestAnimationFrame(() => {
        animateLiquidExpand(autoQueueRef.current, {
          itemSelector: ".auto-draft-card",
          duration: 0.42,
          stagger: 0.045,
        });
      });
    } catch (err) {
      setAutoError(err instanceof Error ? err.message : "Could not parse uploaded receipt.");
    } finally {
      setParsingReceipts(false);
    }
  };

  const updateAutoDraft = (draftId: string, patch: Partial<ParsedReceiptDraft>) => {
    setAutoDrafts((prev) => prev.map((d) => (d.draftId === draftId ? { ...d, ...patch } : d)));
    if (autoError) setAutoError(null);
  };

  const removeAutoDraft = (draftId: string) => {
    setAutoDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
  };

  const handleAutoClaimToggle = (checked: boolean) => {
    const nextClaim: ClaimFlag = checked ? "Yes" : "No";
    const nextStatus: ClaimStatus = checked ? (autoClaimStatus || "Applied") : "";
    setAutoClaim(nextClaim);
    setAutoClaimStatus(nextStatus);
    setAutoDrafts((prev) =>
      prev.map((d) => ({
        ...d,
        claim: nextClaim,
        claimStatus: nextStatus,
      })),
    );
  };

  const handleAutoClaimStatusChange = (status: ClaimStatus) => {
    setAutoClaimStatus(status);
    setAutoDrafts((prev) =>
      prev.map((d) => (d.claim === "Yes" ? { ...d, claimStatus: status } : d)),
    );
  };

  const isNegative = amountStr.trim().startsWith("-") || Number(amountStr) < 0;
  const errorEntries = Object.entries(errors).filter(([, msg]) => Boolean(msg));

  const categoryOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...categories.map((c) => c.name),
          ...(category && !categories.some((c) => c.name === category) ? [category] : []),
        ]),
      ),
    [categories, category],
  );

  const methodOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...paymentMethods,
          ...(paymentMethod && !paymentMethods.includes(paymentMethod as TrackPaymentMethod)
            ? [paymentMethod]
            : []),
        ]),
      ),
    [paymentMethods, paymentMethod],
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
        className="frost-panel max-h-[90dvh] w-[min(94vw,36rem)] overflow-y-auto glass-scroll p-5 sm:p-6"
      >
        <DialogHeader className="border-b border-glass-edge pb-3.5 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-medium tracking-tight">
            <Receipt className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{initialExpense ? "Edit Expense" : "Log Expense"}</span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            {initialExpense ? "Edit expense details" : "Log a manual or auto-parsed expense"}
          </DialogDescription>

          {!initialExpense && (
            <div
              role="tablist"
              aria-label="Expense entry mode"
              className="glass relative mt-3.5 grid w-full grid-cols-2 rounded-full border border-glass-edge p-1 shadow-[inset_0_1px_0_var(--glass-inner-shine)]"
            >
              <div
                ref={modePillRef}
                aria-hidden="true"
                className="btn-ink pointer-events-none absolute bottom-1 left-1 top-1 rounded-full shadow-sm will-change-transform"
                style={{ width: "calc(50% - 4px)" }}
              />
              <button
                type="button"
                role="tab"
                data-testid="expense-mode-manual"
                aria-selected={entryMode === "manual"}
                onClick={() => handleModeSwitch("manual")}
                className={`relative z-10 inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors duration-200 ${
                  entryMode === "manual"
                    ? "text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Manual</span>
              </button>
              <button
                type="button"
                role="tab"
                data-testid="expense-mode-auto"
                aria-selected={entryMode === "auto"}
                onClick={() => handleModeSwitch("auto")}
                className={`relative z-10 inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors duration-200 ${
                  entryMode === "auto"
                    ? "text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Auto</span>
              </button>
            </div>
          )}
        </DialogHeader>

        <div ref={modePanelRef} className="mt-3.5">
          {entryMode === "manual" || initialExpense ? (
            <form onSubmit={handleSubmitManual} noValidate className="modal-mode-stage space-y-3.5">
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

              <div className="modal-flow-row grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                    aria-describedby={errors.amount ? "exp-amount-error" : undefined}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val !== "" && val !== "-" && !/^-?\d*\.?\d*$/.test(val)) return;
                      setAmountStr(val);
                      if (errors.amount) setErrors((prev) => ({ ...prev, amount: undefined }));
                    }}
                    className="glass-input h-10 rounded-xl border-glass-edge text-xs tabular-nums"
                  />
                  {errors.amount && (
                    <p id="exp-amount-error" className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                      {errors.amount}
                    </p>
                  )}
                </div>
              </div>

              <div className="modal-flow-row grid grid-cols-1 gap-3 sm:grid-cols-2">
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

              <div className="modal-flow-row">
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

              <CompanyClaimCard
                claim={claim}
                claimStatus={claimStatus}
                switchAriaLabel="Mark as company claim"
                switchTestId="manual-company-claim-switch"
                selectId="exp-claim-status"
                onClaimChange={(checked) => {
                  const nextClaim: ClaimFlag = checked ? "Yes" : "No";
                  setClaim(nextClaim);
                  if (!checked) {
                    setClaimStatus("");
                  } else if (!claimStatus) {
                    setClaimStatus("Applied");
                  }
                }}
                onStatusChange={setClaimStatus}
              />

              {/* Compact Google Drive Status Strip */}
              <div className="modal-flow-row frost-panel flex items-center justify-between gap-2 rounded-2xl border border-glass-edge px-3.5 py-2.5 text-[11px]">
                <span className="flex items-center gap-1.5 truncate text-muted-foreground">
                  <CloudCheck
                    className={`h-3.5 w-3.5 shrink-0 ${
                      driveStatus.connected
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {driveStatus.connected
                      ? `Drive Sync: ${driveStatus.email || "Connected"}`
                      : "Google Drive offline"}
                  </span>
                </span>
                {!driveStatus.connected && (
                  <button
                    type="button"
                    disabled={connectingDrive}
                    onClick={handleConnectDrive}
                    className="cursor-pointer font-semibold text-foreground underline-offset-4 hover:underline disabled:opacity-50"
                  >
                    {connectingDrive ? "Connecting..." : "Connect Drive"}
                  </button>
                )}
              </div>

              <div className="modal-flow-row flex items-center gap-2.5 border-t border-glass-edge pt-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  className="glass settings-trigger-btn liquid-press h-10 flex-1 rounded-full border border-glass-edge text-xs font-medium"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  data-testid="save-expense-btn"
                  className="btn-ink settings-trigger-btn liquid-press h-10 flex-1 rounded-full text-xs font-semibold"
                >
                  {initialExpense ? "Save Changes" : "Save Expense"}
                </Button>
              </div>
            </form>
          ) : (
            <div data-testid="expense-auto-panel" className="modal-mode-stage space-y-3.5">
              {/* Google Drive Sync Bar */}
              <div className="modal-flow-row frost-panel flex items-center justify-between gap-2 rounded-2xl border border-glass-edge px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <CloudCheck
                    className={`h-4 w-4 shrink-0 ${
                      driveStatus.connected
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-muted-foreground"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-foreground">
                    {driveStatus.connected
                      ? driveStatus.email || "Google Drive Connected"
                      : "Google Drive Not Connected"}
                  </span>
                </div>
                {driveStatus.connected ? (
                  <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Drive Sync ON
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    data-testid="track-connect-drive-btn"
                    disabled={connectingDrive}
                    onClick={handleConnectDrive}
                    className="btn-ink settings-trigger-btn liquid-press h-7 rounded-full px-3 text-[11px] font-semibold"
                  >
                    {connectingDrive ? "Connecting..." : "Connect Drive"}
                  </Button>
                )}
              </div>

              {autoError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-500/40 bg-rose-500/12 p-3 text-xs text-rose-700 dark:text-rose-300"
                >
                  {autoError}
                </div>
              )}

              {/* Hidden Receipt File Input (supports single or multiple receipt selection) */}
              <input
                ref={singleFileInputRef}
                data-testid="auto-single-file-input"
                type="file"
                multiple
                accept="image/*,.pdf,.csv,.txt,.json,.html,.htm,.eml"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleReceiptFilesSelected(e.target.files);
                  }
                  e.currentTarget.value = "";
                }}
              />

              {/* Streamlined Upload Receipt Liquid Glass Card */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFiles(true);
                }}
                onDragLeave={() => setIsDraggingFiles(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFiles(false);
                  if (e.dataTransfer.files?.length) {
                    void handleReceiptFilesSelected(e.dataTransfer.files);
                  }
                }}
                className={`modal-flow-row frost-panel flex items-center justify-center rounded-2xl border border-dashed p-5 transition-all duration-300 ${
                  isDraggingFiles
                    ? "scale-[1.01] border-primary bg-glass-strong/75"
                    : "border-glass-edge"
                }`}
              >
                <Button
                  type="button"
                  size="sm"
                  data-testid="auto-single-upload-btn"
                  disabled={parsingReceipts || submittingAuto}
                  onClick={() => singleFileInputRef.current?.click()}
                  className="btn-ink settings-trigger-btn liquid-press h-10 gap-2 rounded-full px-5 text-xs font-semibold shadow-sm"
                >
                  {parsingReceipts ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Upload Receipt</span>
                </Button>
              </div>

              {/* Company Claim Switch (Available & Synced in Auto Mode) */}
              <CompanyClaimCard
                claim={autoClaim}
                claimStatus={autoClaimStatus}
                switchAriaLabel="Mark uploaded receipts as company claim"
                switchTestId="auto-company-claim-switch"
                selectId="auto-exp-claim-status"
                onClaimChange={handleAutoClaimToggle}
                onStatusChange={handleAutoClaimStatusChange}
              />

              {/* Sorted Parsed Receipt Review Queue */}
              {autoDrafts.length > 0 && (
                <div ref={autoQueueRef} data-testid="auto-parsed-queue" className="modal-flow-row space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <FileSpreadsheet className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <span>Auto-Sorted Entries ({autoDrafts.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        animateLiquidCollapse(autoQueueRef.current, () => setAutoDrafts([]), 0.18)
                      }
                      className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground"
                    >
                      Clear all
                    </button>
                  </div>

                  <div className="glass-scroll max-h-60 space-y-2.5 overflow-y-auto pr-1">
                    {autoDrafts.map((draft) => {
                      const draftIsTravel = draft.category.trim().toLowerCase() === "travel";
                      return (
                        <div
                          key={draft.draftId}
                          data-testid={`auto-draft-${draft.draftId}`}
                          className="auto-draft-card frost-panel space-y-2 rounded-2xl border border-glass-edge p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="truncate text-[11px] font-medium text-foreground">
                                {draft.fileName}
                              </span>
                              <span
                                title={draft.matchedLabel ? `Matched: ${draft.matchedLabel}` : undefined}
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  draft.confidence === "high"
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    : draft.confidence === "medium"
                                      ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                                      : "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                                }`}
                              >
                                {draft.confidence === "high"
                                  ? "Sorted"
                                  : draft.confidence === "medium"
                                    ? "Verify"
                                    : "Enter amount"}
                              </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updateAutoDraft(draft.draftId, {
                                    claim: draft.claim === "Yes" ? "No" : "Yes",
                                    claimStatus:
                                      draft.claim === "Yes" ? "" : autoClaimStatus || "Applied",
                                  })
                                }
                                className={`cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                  draft.claim === "Yes"
                                    ? "border-amber-500/40 bg-amber-500/18 text-amber-800 dark:text-amber-300"
                                    : "border-glass-edge bg-glass/60 text-muted-foreground"
                                }`}
                              >
                                {draft.claim === "Yes" ? "Claim: Yes" : "Claim"}
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${draft.fileName}`}
                                onClick={(e) => {
                                  const cardEl = e.currentTarget.closest(
                                    ".auto-draft-card",
                                  ) as HTMLElement | null;
                                  animateLiquidCollapse(
                                    cardEl,
                                    () => removeAutoDraft(draft.draftId),
                                    0.18,
                                  );
                                }}
                                className="cursor-pointer rounded-full p-1 text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <Input
                              type="date"
                              aria-label={`Date for ${draft.fileName}`}
                              value={draft.date}
                              onChange={(e) =>
                                updateAutoDraft(draft.draftId, { date: e.target.value })
                              }
                              className="glass-input h-8 rounded-xl border-glass-edge text-xs"
                            />
                            <Input
                              type="text"
                              inputMode="decimal"
                              aria-label={`Amount for ${draft.fileName}`}
                              placeholder={`Amount (${currencySymbol})`}
                              value={draft.amount === 0 ? "" : String(draft.amount)}
                              onChange={(e) => {
                                const v = e.target.value;
                                if (v !== "" && v !== "-" && !/^-?\d*\.?\d*$/.test(v)) return;
                                updateAutoDraft(draft.draftId, {
                                  amount: v === "" || v === "-" ? 0 : Number(v),
                                });
                              }}
                              className="glass-input h-8 rounded-xl border-glass-edge text-xs tabular-nums"
                            />
                            <Select
                              value={draft.category}
                              onValueChange={(val) =>
                                updateAutoDraft(draft.draftId, { category: val })
                              }
                            >
                              <SelectTrigger
                                aria-label={`Category for ${draft.fileName}`}
                                className="glass-input h-8 rounded-xl border-glass-edge text-xs"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="z-[100]">
                                {categoryOptions.map((cat) => (
                                  <SelectItem key={cat} value={cat} className="rounded-xl text-xs">
                                    {cat}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={draft.paymentMethod}
                              onValueChange={(val) =>
                                updateAutoDraft(draft.draftId, {
                                  paymentMethod: val as TrackPaymentMethod,
                                })
                              }
                            >
                              <SelectTrigger
                                aria-label={`Payment method for ${draft.fileName}`}
                                className="glass-input h-8 rounded-xl border-glass-edge text-xs"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="z-[100]">
                                {methodOptions.map((m) => (
                                  <SelectItem key={m} value={m} className="rounded-xl text-xs">
                                    {m}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <Input
                            type="text"
                            aria-label={`Description for ${draft.fileName}`}
                            placeholder="Description"
                            value={draft.description}
                            onChange={(e) =>
                              updateAutoDraft(draft.draftId, { description: e.target.value })
                            }
                            className="glass-input h-8 rounded-xl border-glass-edge text-xs"
                          />

                          {draftIsTravel && (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <Input
                                type="text"
                                aria-label={`From for ${draft.fileName}`}
                                placeholder="From"
                                value={draft.from}
                                onChange={(e) =>
                                  updateAutoDraft(draft.draftId, { from: e.target.value })
                                }
                                className="glass-input h-8 rounded-xl border-glass-edge text-xs"
                              />
                              <Input
                                type="text"
                                aria-label={`To for ${draft.fileName}`}
                                placeholder="To"
                                value={draft.to}
                                onChange={(e) =>
                                  updateAutoDraft(draft.draftId, { to: e.target.value })
                                }
                                className="glass-input h-8 rounded-xl border-glass-edge text-xs"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="modal-flow-row flex items-center gap-2.5 border-t border-glass-edge pt-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  className="glass settings-trigger-btn liquid-press h-10 flex-1 rounded-full border border-glass-edge text-xs font-medium"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  data-testid="save-auto-expenses-btn"
                  disabled={parsingReceipts || submittingAuto || autoDrafts.length === 0}
                  onClick={() => void submitAutoDraftsList(autoDrafts)}
                  className="btn-ink settings-trigger-btn liquid-press h-10 flex-1 rounded-full text-xs font-semibold"
                >
                  {submittingAuto
                    ? "Syncing to Drive..."
                    : `Auto Log (${autoDrafts.length})`}
                </Button>
              </div>
            </div>
          )}
        </div>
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

  const previewDates = useMemo(
    () =>
      open && parseIsoDate(startDate) && Number(amountStr) > 0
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
        : [],
    [open, startDate, amountStr, name, category, plan, autoPay, viewYear, viewMonth],
  );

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
        className="frost-panel max-h-[90dvh] w-[min(94vw,30rem)] overflow-y-auto glass-scroll p-5 sm:p-6"
      >
        <DialogHeader className="border-b border-glass-edge pb-3 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <PiggyBank className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{initialInvestment ? "Edit Investment" : "Add Investment"}</span>
          </DialogTitle>
          <DialogDescription className="sr-only">
            Configure investment auto-pay plan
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
      <DialogContent className="frost-panel max-h-[88dvh] w-[min(94vw,30rem)] overflow-y-auto glass-scroll p-5 sm:p-6">
        {row && (
          <>
            <DialogHeader className="border-b border-glass-edge pb-3 text-left">
              <DialogTitle className="flex items-center gap-2 text-base font-semibold">
                <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{formatReadableDate(row.date)}</span>
              </DialogTitle>
              <DialogDescription className="sr-only">
                Daily spending and investment breakdown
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
