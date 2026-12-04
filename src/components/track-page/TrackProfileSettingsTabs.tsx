import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Calculator,
  Check,
  Download,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  formatCurrency,
  formatPercent,
  roundCurrency,
  type TrackCategoryConfig,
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
// Tracker Settings Tab (Income, Currency, Warning Threshold, Budgets, Places, CSV)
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
  const [newPlace, setNewPlace] = useState("");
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

  const totalBudget = roundCurrency(
    settings.categories.reduce((s, c) => s + Math.max(0, c.monthlyBudget), 0),
  );
  const totalSalaryPct = settings.categories.reduce((s, c) => s + c.salaryPercent, 0);

  const updateCategoryField = (
    catId: string,
    patch: Partial<Pick<TrackCategoryConfig, "monthlyBudget" | "salaryPercent">>,
  ) => {
    const nextCategories = settings.categories.map((c) =>
      c.id === catId ? { ...c, ...patch } : c,
    );
    onSaveSettings({ ...settings, categories: nextCategories });
  };

  const applySalaryPercentages = () => {
    const baseSalary = effectiveSalary;
    if (salaryDirtyRef.current && baseSalary >= 0) {
      salaryDirtyRef.current = false;
      onAutoSyncProfile?.({
        ...profile,
        monthlySalary: roundCurrency(baseSalary),
      });
    }
    const nextCategories = settings.categories.map((c) => ({
      ...c,
      monthlyBudget: Math.round(baseSalary * c.salaryPercent),
    }));
    onSaveSettings({ ...settings, categories: nextCategories });
  };

  const resetBudgetsToZero = () => {
    const nextCategories = settings.categories.map((c) => ({
      ...c,
      monthlyBudget: 0,
    }));
    onSaveSettings({ ...settings, categories: nextCategories });
  };

  const handleAddPlace = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPlace.trim();
    if (!cleaned) return;
    if (settings.savedPlaces.some((p) => p.toLowerCase() === cleaned.toLowerCase())) {
      setNewPlace("");
      return;
    }
    onSaveSettings({
      ...settings,
      savedPlaces: [...settings.savedPlaces, cleaned],
    });
    setNewPlace("");
  };

  const handleRemovePlace = (place: string) => {
    onSaveSettings({
      ...settings,
      savedPlaces: settings.savedPlaces.filter((p) => p !== place),
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Row: Monthly Income + Preferences + Places / CSV */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <GlassCard
          variant="panel"
          padding="md"
          style={{ "--box-delay": "0ms" } as CSSProperties}
          className="frost-panel box-lens-open space-y-4 border border-glass-edge lg:col-span-6"
        >
          <div className="flex items-center gap-2 border-b border-glass-edge pb-3">
            <SlidersHorizontal className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <div>
              <h2 className="text-base font-medium text-foreground">Income &amp; Preferences</h2>
              <p className="text-xs text-muted-foreground">
                Take-home salary, currency, and budget alert threshold.
              </p>
            </div>
          </div>

          {/* Monthly Salary Form */}
          <form onSubmit={handleSaveSalary} className="space-y-3 border-b border-glass-edge pb-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="prof-salary"
                  className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                >
                  <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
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

            <div className="flex justify-end">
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

          {/* Currency */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-foreground">Currency Symbol</p>
              <p className="text-[11px] text-muted-foreground">Shown across Overview, Daily, and Ledger</p>
            </div>
            <div className="inline-flex rounded-full border border-glass-edge bg-glass/60 p-1">
              {CURRENCY_OPTIONS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => onSaveSettings({ ...settings, currencySymbol: sym })}
                  className={`liquid-press h-8 min-w-9 cursor-pointer rounded-full px-3 text-xs font-semibold transition-all ${
                    settings.currencySymbol === sym
                      ? "btn-ink shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          {/* Warning Threshold */}
          <div className="space-y-2 border-t border-glass-edge pt-3">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="warning-threshold-slider" className="font-medium text-foreground">
                Warning Threshold (% of budget)
              </label>
              <span className="font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                {Math.round(settings.warningThreshold * 100)}%
              </span>
            </div>
            <Slider
              id="warning-threshold-slider"
              aria-label="Warning threshold percentage"
              min={10}
              max={100}
              step={5}
              value={[Math.round(settings.warningThreshold * 100)]}
              onValueChange={([pct]) =>
                pct !== undefined &&
                onSaveSettings({ ...settings, warningThreshold: pct / 100 })
              }
            />
            <p className="text-[11px] text-muted-foreground">
              Categories turn amber on Overview once spending reaches this share of their budget.
            </p>
          </div>
        </GlassCard>

        {/* Saved Places + CSV Data Management */}
        <GlassCard
          variant="panel"
          padding="md"
          style={{ "--box-delay": "50ms" } as CSSProperties}
          className="frost-panel box-lens-open flex flex-col justify-between space-y-4 border border-glass-edge lg:col-span-6"
        >
          <div className="space-y-3">
            <div className="border-b border-glass-edge pb-3">
              <h2 className="text-base font-medium text-foreground">Saved Places (From / To)</h2>
              <p className="text-xs text-muted-foreground">
                Quick-fill origins &amp; destinations when logging expenses.
              </p>
            </div>

            <form onSubmit={handleAddPlace} className="flex gap-2">
              <Input
                type="text"
                aria-label="New saved place"
                value={newPlace}
                onChange={(e) => setNewPlace(e.target.value)}
                placeholder="Add place (e.g. Metro Station)"
                className="glass-input h-9 flex-1 rounded-full border-glass-edge px-3.5 text-xs"
              />
              <Button
                type="submit"
                size="sm"
                className="btn-ink settings-trigger-btn h-9 gap-1 rounded-full px-3.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </Button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {settings.savedPlaces.length === 0 ? (
                <span className="text-xs text-muted-foreground">No saved places yet.</span>
              ) : (
                settings.savedPlaces.map((place) => (
                  <span
                    key={place}
                    className="inline-flex items-center gap-1.5 rounded-full border border-glass-edge bg-glass/70 py-1 pl-3 pr-2 text-xs text-foreground"
                  >
                    <span>{place}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${place}`}
                      onClick={() => handleRemovePlace(place)}
                      className="cursor-pointer rounded-full p-0.5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>

          {/* CSV Import / Export / Reset */}
          <div className="space-y-2 border-t border-glass-edge pt-3">
            <p className="text-xs font-medium text-foreground">Spreadsheet Portability &amp; Reset</p>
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
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onExportCsv}
                className="glass settings-trigger-btn h-8 gap-1.5 rounded-full border border-glass-edge px-3 text-xs"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => csvInputRef.current?.click()}
                className="glass settings-trigger-btn h-8 gap-1.5 rounded-full border border-glass-edge px-3 text-xs"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Import CSV</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRequestRestoreSample}
                className="glass settings-trigger-btn h-8 gap-1.5 rounded-full border border-glass-edge px-3 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore Sample</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onRequestClearAll}
                className="settings-trigger-btn h-8 gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-3 text-xs text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start Blank</span>
              </Button>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Category Budgets & % of Salary Table */}
      <GlassCard
        variant="panel"
        padding="md"
        style={{ "--box-delay": "100ms" } as CSSProperties}
        className="frost-panel box-lens-open border border-glass-edge"
      >
        <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-medium text-foreground">Category Budgets &amp; Salary Share</h2>
            <p className="text-xs text-muted-foreground">
              Linked Monthly Salary: <strong>{formatCurrency(effectiveSalary, settings.currencySymbol)}</strong>. Edit budgets directly or apply your % of Salary plan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetBudgetsToZero}
              className="glass settings-trigger-btn h-8 rounded-full border border-glass-edge px-3 text-xs"
            >
              Reset Budgets to 0
            </Button>
            <Button
              type="button"
              size="sm"
              data-testid="apply-salary-pct-btn"
              onClick={applySalaryPercentages}
              className="btn-ink settings-trigger-btn h-8 gap-1.5 rounded-full px-3.5 text-xs font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Apply % of Salary</span>
            </Button>
          </div>
        </div>

        <div className="glass-scroll overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-glass-edge text-[11px] font-medium text-muted-foreground">
                <th className="py-2.5 pr-3">Category</th>
                <th className="px-3 py-2.5">Monthly Budget ({settings.currencySymbol})</th>
                <th className="px-3 py-2.5">% of Salary</th>
                <th className="py-2.5 pl-3 text-right">Salary × %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-glass-edge/60">
              {settings.categories.map((cat) => {
                const suggested = Math.round(effectiveSalary * cat.salaryPercent);
                return (
                  <tr key={cat.id} className="hover:bg-glass/40">
                    <td className="py-2 pr-3 font-medium text-foreground">{cat.name}</td>
                    <td className="px-3 py-2">
                      <NumericInput
                        min={0}
                        ariaLabel={`${cat.name} monthly budget`}
                        value={cat.monthlyBudget}
                        onValueChange={(val) =>
                          updateCategoryField(cat.id, {
                            monthlyBudget: Math.max(0, roundCurrency(val)),
                          })
                        }
                        className="glass-input h-8 w-32 rounded-xl border-glass-edge px-2.5 text-xs tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <NumericInput
                          min={0}
                          max={100}
                          ariaLabel={`${cat.name} salary percent`}
                          value={roundCurrency(cat.salaryPercent * 100)}
                          onValueChange={(val) =>
                            updateCategoryField(cat.id, {
                              salaryPercent: Math.min(1, Math.max(0, val / 100)),
                            })
                          }
                          className="glass-input h-8 w-24 rounded-xl border-glass-edge px-2.5 text-xs tabular-nums"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                    </td>
                    <td className="py-2 pl-3 text-right tabular-nums text-muted-foreground">
                      {formatCurrency(suggested, settings.currencySymbol)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-glass-edge font-semibold text-foreground">
                <td className="py-2.5 pr-3">Total Monthly Budget</td>
                <td data-testid="settings-total-budget" className="px-3 py-2.5 tabular-nums">
                  {formatCurrency(totalBudget, settings.currencySymbol)}
                </td>
                <td className="px-3 py-2.5 tabular-nums">{formatPercent(totalSalaryPct)}</td>
                <td className="py-2.5 pl-3 text-right tabular-nums text-muted-foreground">
                  {formatCurrency(Math.round(effectiveSalary * totalSalaryPct), settings.currencySymbol)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
