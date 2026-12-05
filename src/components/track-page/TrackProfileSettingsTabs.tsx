import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Calculator,
  Check,
  Coins,
  Download,
  FolderSync,
  RotateCcw,
  Trash2,
  Upload,
  Wallet,
} from "lucide-react";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  playSettingsLiquidSound,
  triggerSettingsHaptic,
} from "@/components/SettingsControl";
import {
  formatCurrency,
  roundCurrency,
  type TrackProfile,
  type TrackSettings,
} from "@/lib/track-tracker";

// ----------------------------------------------------------------------------
// String-buffered numeric input so clearing "0" or typing decimals ("1.6") works
// cleanly without snapping the cursor or stripping trailing decimal points.
// ----------------------------------------------------------------------------
function NumericInput({
  value,
  onValueChange,
  min = 0,
  max,
  integerOnly = false,
  id,
  ariaLabel,
  ariaInvalid,
  className,
}: {
  value: number;
  onValueChange: (next: number) => void;
  min?: number;
  max?: number;
  integerOnly?: boolean;
  id?: string;
  ariaLabel?: string;
  ariaInvalid?: boolean;
  className?: string;
}) {
  const [text, setText] = useState(() => String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(String(value));
    }
  }, [value, focused]);

  const sanitizeBound = (n: number) => {
    let v = integerOnly ? Math.round(n) : n;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    return v;
  };

  return (
    <Input
      id={id}
      type="text"
      inputMode={integerOnly ? "numeric" : "decimal"}
      aria-label={ariaLabel}
      aria-invalid={ariaInvalid}
      value={text}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const nextRaw = e.target.value;
        if (
          nextRaw !== "" &&
          nextRaw !== "-" &&
          !/^-?\d*\.?\d*$/.test(nextRaw)
        ) {
          return;
        }
        setText(nextRaw);
        if (nextRaw === "" || nextRaw === "-" || nextRaw.endsWith(".")) {
          if (nextRaw === "") onValueChange(0);
          return;
        }
        const parsed = Number(nextRaw);
        if (Number.isFinite(parsed)) {
          onValueChange(min < 0 ? parsed : sanitizeBound(parsed));
        }
      }}
      onBlur={() => {
        setFocused(false);
        const trimmed = text.trim();
        if (!trimmed || trimmed === "-" || trimmed === ".") {
          const fallback = sanitizeBound(0);
          setText(String(fallback));
          onValueChange(fallback);
          return;
        }
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed)) {
          setText(String(value));
          return;
        }
        const clamped = min < 0 ? parsed : sanitizeBound(parsed);
        setText(String(clamped));
        onValueChange(clamped);
      }}
      className={className}
    />
  );
}

// ----------------------------------------------------------------------------
// Tracker Settings Tab (Income, Compact Currency Bar, CSV/Reset, Slide-Gated Budgets)
// ----------------------------------------------------------------------------
const CURRENCY_OPTIONS = ["₹", "$", "€", "£"] as const;

export function TrackSettingsTab({
  settings,
  profile,
  onSaveProfile,
  onAutoSyncProfile,
  onSaveSettings,
  onExportCsv,
  onImportCsvFile,
  onRequestRestoreSample,
  onRequestClearAll,
}: {
  settings: TrackSettings;
  profile: TrackProfile;
  onSaveProfile: (next: TrackProfile) => void;
  onAutoSyncProfile?: (next: TrackProfile) => void;
  onSaveSettings: (next: TrackSettings) => void;
  onExportCsv: () => void;
  onImportCsvFile: (file: File) => void;
  onRequestRestoreSample: () => void;
  onRequestClearAll: () => void;
}) {
  const csvInputRef = useRef<HTMLInputElement>(null);

  const [salaryDraft, setSalaryDraft] = useState<number>(profile.monthlySalary);
  const [salaryError, setSalaryError] = useState<string | null>(null);
  const salaryDirtyRef = useRef(false);
  const salaryDraftRef = useRef(profile.monthlySalary);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const autoSyncRef = useRef(onAutoSyncProfile);
  autoSyncRef.current = onAutoSyncProfile;

  useEffect(() => {
    setSalaryDraft(profile.monthlySalary);
    salaryDraftRef.current = profile.monthlySalary;
    salaryDirtyRef.current = false;
  }, [profile.monthlySalary]);

  useEffect(() => {
    return () => {
      const nextSalary = salaryDraftRef.current;
      if (
        salaryDirtyRef.current &&
        autoSyncRef.current &&
        Number.isFinite(nextSalary) &&
        nextSalary >= 0
      ) {
        autoSyncRef.current({
          ...profileRef.current,
          monthlySalary: roundCurrency(Math.max(0, nextSalary)),
        });
      }
    };
  }, []);

  const effectiveSalary = Number.isFinite(salaryDraft) ? Math.max(0, salaryDraft) : 0;
  const annualSalary = roundCurrency(effectiveSalary * 12);

  const handleSaveSalary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(salaryDraft) || salaryDraft < 0) {
      setSalaryError("Monthly salary cannot be negative.");
      return;
    }
    setSalaryError(null);
    salaryDirtyRef.current = false;
    onSaveProfile({
      ...profile,
      monthlySalary: roundCurrency(salaryDraft),
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Row: Monthly Income + Compact Currency Bar & Ledger Data */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Monthly Income Card */}
        <GlassCard
          variant="panel"
          padding="md"
          style={{ "--box-delay": "0ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col justify-between space-y-4 border border-glass-edge lg:col-span-7"
        >
          <div className="flex items-center gap-2.5 border-b border-glass-edge pb-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border border-glass-edge bg-glass/70 text-foreground">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-base font-medium text-foreground">Monthly Income</h2>
          </div>

          <form onSubmit={handleSaveSalary} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-salary"
                  className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                >
                  <span>Monthly Salary ({settings.currencySymbol})</span>
                </label>
                <NumericInput
                  id="prof-salary"
                  min={-1000000000}
                  value={salaryDraft}
                  ariaInvalid={Boolean(salaryError)}
                  onValueChange={(nextVal) => {
                    setSalaryError(null);
                    setSalaryDraft(nextVal);
                    salaryDraftRef.current = nextVal;
                    salaryDirtyRef.current = true;
                  }}
                  className="glass-input h-10 rounded-xl border-glass-edge text-sm font-semibold tabular-nums"
                />
              </div>

              <div className="glass flex flex-col justify-center rounded-xl border border-glass-edge px-3.5 py-2">
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Calculator className="h-3 w-3" aria-hidden="true" />
                  Annual Take-Home
                </span>
                <p
                  data-testid="profile-annual-salary"
                  className="text-base font-semibold tabular-nums text-foreground"
                >
                  {formatCurrency(annualSalary, settings.currencySymbol)}
                </p>
              </div>
            </div>

            {salaryError && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400">{salaryError}</p>
            )}

            <div className="flex justify-end pt-1">
              <Button
                type="submit"
                data-testid="save-profile-btn"
                size="sm"
                className="btn-ink settings-trigger-btn h-8 gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Save Income</span>
              </Button>
            </div>
          </form>
        </GlassCard>

        {/* Compact Currency Bar & Ledger Data Management */}
        <GlassCard
          variant="panel"
          padding="md"
          style={{ "--box-delay": "50ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col justify-between space-y-4 border border-glass-edge lg:col-span-5"
        >
          {/* Compact Currency Bar */}
          <div className="glass flex items-center justify-between gap-3 rounded-2xl border border-glass-edge px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="text-xs font-medium text-foreground">Currency</span>
            </div>
            <div
              role="radiogroup"
              aria-label="Currency symbol"
              className="inline-flex items-center rounded-full border border-glass-edge bg-glass/70 p-0.5"
            >
              {CURRENCY_OPTIONS.map((sym) => {
                const selected = settings.currencySymbol === sym;
                return (
                  <button
                    key={sym}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      triggerSettingsHaptic(true);
                      playSettingsLiquidSound(true);
                      onSaveSettings({ ...settings, currencySymbol: sym });
                    }}
                    className={`liquid-press h-7 min-w-8 cursor-pointer rounded-full px-2.5 text-xs font-semibold transition-all ${
                      selected
                        ? "btn-ink shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
          </div>

          {/* CSV Import / Export / Reset */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <FolderSync className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <h2 className="text-xs font-medium text-foreground">
                Spreadsheet Portability &amp; Reset
              </h2>
            </div>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportCsvFile(file);
                e.currentTarget.value = "";
              }}
            />
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onExportCsv}
                className="glass settings-trigger-btn h-8 justify-center gap-1.5 rounded-full border border-glass-edge px-3 text-xs"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => csvInputRef.current?.click()}
                className="glass settings-trigger-btn h-8 justify-center gap-1.5 rounded-full border border-glass-edge px-3 text-xs"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Import CSV</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRequestRestoreSample}
                className="glass settings-trigger-btn h-8 justify-center gap-1.5 rounded-full border border-glass-edge px-3 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore Sample</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRequestClearAll}
                className="settings-trigger-btn h-8 justify-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-3 text-xs text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start Blank</span>
              </Button>
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
