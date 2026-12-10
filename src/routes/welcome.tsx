import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CloudUpload,
  FolderLock,
  LogOut,
  Sparkles,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/GlassCard";
import { SilkBackground } from "@/components/SilkBackground";
import { ProfileCard } from "@/components/profile/ProfileCard";
import { TrackSettingsTab } from "@/components/track-page/TrackProfileSettingsTabs";
import { TrackConfirmDialog } from "@/components/track-page/TrackModals";
import { signOut, useAuthState } from "@/lib/auth";
import { loadSavedTodos } from "@/components/task-page/autoPlanner";
import { loadHaloState } from "@/lib/halo-store";
import {
  getCustomCloudFolderName,
  hasVaultPassword,
  isDriveConnected,
  loadPersonalDetails,
  loadVaultDocuments,
  savePersonalDetails,
  type PersonalDetailsRecord,
} from "@/lib/google-drive-vault";
import { formatVaultFolderName, sanitizeUsernameId } from "@/lib/username-id";
import {
  createBlankTrackState,
  exportExpensesToCsv,
  formatCurrency,
  getTodayIso,
  importExpensesFromCsv,
  loadTrackState,
  saveTrackState,
  type TrackProfile,
  type TrackSettings,
  type TrackStoreState,
} from "@/lib/track-tracker";

export const Route = createFileRoute("/welcome")({
  head: () => ({
    meta: [
      { title: "Account — Xperter" },
      { name: "description", content: "Manage your Xperter master profile, contacts, and finance preferences." },
      { property: "og:title", content: "Account — Xperter" },
      { property: "og:description", content: "Manage your Xperter master profile, contacts, and finance preferences." },
    ],
  }),
  component: Welcome,
});

function Welcome() {
  const nav = useNavigate();
  const { user, authReady } = useAuthState();

  const effectiveUid = user?.uid || "local_user";
  const currentUsername = sanitizeUsernameId(
    user?.lumenId || user?.name || user?.email?.split("@")[0] || "user",
  );
  const fallbackName = user?.name || "";
  const fallbackEmail = user?.email || "";

  const [personalDetails, setPersonalDetails] = useState<PersonalDetailsRecord>(() =>
    loadPersonalDetails(effectiveUid, fallbackName, fallbackEmail),
  );
  const [trackState, setTrackState] = useState<TrackStoreState>(() => loadTrackState());
  const [confirmBlankOpen, setConfirmBlankOpen] = useState(false);

  const todayIso = useMemo(() => getTodayIso(), []);
  const driveConnected = isDriveConnected();
  const vaultHasPass = hasVaultPassword(effectiveUid);
  const vaultDocsCount = useMemo(
    () => loadVaultDocuments(effectiveUid, currentUsername).length,
    [effectiveUid, currentUsername],
  );
  const tasksCount = useMemo(
    () => loadSavedTodos().filter((t) => !t.completed).length,
    [],
  );
  const haloState = useMemo(() => loadHaloState(effectiveUid), [effectiveUid]);
  const cloudFolderName = getCustomCloudFolderName(effectiveUid);
  const vaultFolderName = formatVaultFolderName(currentUsername);

  useEffect(() => {
    if (authReady && !user) {
      nav({ to: "/sign-in" });
    }
  }, [authReady, user, nav]);

  useEffect(() => {
    const syncDetails = () => {
      setPersonalDetails(loadPersonalDetails(effectiveUid, fallbackName, fallbackEmail));
    };
    syncDetails();
    window.addEventListener("xperter-master-profile-updated", syncDetails);
    return () => {
      window.removeEventListener("xperter-master-profile-updated", syncDetails);
    };
  }, [effectiveUid, fallbackName, fallbackEmail]);

  useEffect(() => {
    const syncTrack = () => {
      setTrackState(loadTrackState());
    };
    syncTrack();
    window.addEventListener("xperter-track-updated", syncTrack);
    window.addEventListener("storage", syncTrack);
    return () => {
      window.removeEventListener("xperter-track-updated", syncTrack);
      window.removeEventListener("storage", syncTrack);
    };
  }, []);

  const updateTrack = (updater: (prev: TrackStoreState) => TrackStoreState) => {
    setTrackState((prev) => {
      const next = updater(prev);
      saveTrackState(next);
      return next;
    });
  };

  const handleSavePersonalDetailsForm = (e: React.FormEvent) => {
    e.preventDefault();
    savePersonalDetails(effectiveUid, {
      ...personalDetails,
      fullName: personalDetails.fullName.trim() || fallbackName,
      personalEmail: personalDetails.personalEmail.trim() || fallbackEmail,
    });
    toast.success("Personal details saved across workspace");
  };

  const handleSaveProfile = (nextProfile: TrackProfile, silent = false) => {
    updateTrack((prev) => ({
      ...prev,
      profile: nextProfile,
    }));
    if (!silent) {
      toast.success("Income settings saved");
    }
  };

  const handleSaveSettings = (nextSettings: TrackSettings) => {
    updateTrack((prev) => ({
      ...prev,
      settings: nextSettings,
    }));
  };

  const handleExportCsv = () => {
    const csv = exportExpensesToCsv(trackState.expenses);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `xperter-track-expenses-${todayIso.slice(0, 7)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${trackState.expenses.length} expenses`);
  };

  const handleImportCsvFile = async (file: File) => {
    try {
      const text = await file.text();
      const { imported, skipped, duplicates } = importExpensesFromCsv(
        text,
        trackState.settings.categories.map((c) => c.name),
        trackState.expenses,
      );
      if (imported.length === 0) {
        if (duplicates > 0) {
          toast.info(`All ${duplicates} row${duplicates === 1 ? "" : "s"} already exist in Track`);
        } else {
          toast.error("No valid expense rows found in CSV");
        }
        return;
      }
      updateTrack((prev) => ({
        ...prev,
        expenses: [...imported, ...prev.expenses],
      }));
      const notes: string[] = [];
      if (duplicates > 0) notes.push(`${duplicates} duplicate${duplicates === 1 ? "" : "s"} skipped`);
      if (skipped > 0) notes.push(`${skipped} invalid skipped`);
      toast.success(
        `Imported ${imported.length} expense${imported.length === 1 ? "" : "s"}${
          notes.length > 0 ? ` (${notes.join(", ")})` : ""
        }`,
      );
    } catch {
      toast.error("Could not read CSV file");
    }
  };

  const handleStartBlank = () => {
    setConfirmBlankOpen(false);
    const blank = createBlankTrackState(todayIso);
    updateTrack(() => blank);
    toast.success("Started blank Track ledger");
  };

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out");
    nav({ to: "/sign-in" });
  };

  if (!authReady) {
    return (
      <main className="relative flex min-h-dvh items-center justify-center px-4 py-8 text-foreground">
        <SilkBackground />
        <div className="py-8 text-center text-sm text-muted-foreground">
          Checking session…
        </div>
      </main>
    );
  }

  return (
    <main
      data-testid="account-page-root"
      className="glass-scroll relative min-h-dvh w-full overflow-y-auto overflow-x-hidden px-3.5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] sm:px-6 md:px-8 lg:px-10 text-foreground"
    >
      <SilkBackground />

      <div className="mx-auto flex w-full max-w-[1280px] flex-col pb-6">
        {/* UNIFIED LIQUID GLASS ACCOUNT SHELL */}
        <GlassCard
          variant="panel"
          padding="none"
          className="frost-panel box-lens-open flex flex-col divide-y divide-glass-edge overflow-hidden border border-glass-edge"
        >
          {/* 1. Unified Command Header Band */}
          <div className="flex flex-col gap-4 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            {/* Left: Identity & Active Email */}
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="bg-pearl flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-glass-edge shadow-sm">
                <UserRound className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    Account
                  </h1>
                  <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5 text-[10px] font-semibold text-foreground/85">
                    @{currentUsername}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {personalDetails.personalEmail || user?.email || ""}
                </p>
              </div>
            </div>

            {/* Center: Integrated Stat Triad */}
            <div className="grid w-full grid-cols-3 divide-x divide-glass-edge text-center lg:max-w-[400px]">
              <div className="px-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Salary
                </span>
                <strong className="mt-0.5 block truncate text-sm font-semibold tabular-nums text-foreground">
                  {formatCurrency(
                    trackState.profile.monthlySalary,
                    trackState.settings.currencySymbol,
                  )}
                </strong>
              </div>
              <div className="px-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Vault Docs
                </span>
                <strong className="mt-0.5 block text-sm font-semibold tabular-nums text-foreground">
                  {vaultDocsCount}
                </strong>
              </div>
              <div className="px-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Tasks
                </span>
                <strong className="mt-0.5 block text-sm font-semibold tabular-nums text-foreground">
                  {tasksCount}
                </strong>
              </div>
            </div>

            {/* Right: Navigation & Sign Out */}
            <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
              <Link
                to="/app/page-2"
                className="glass liquid-press settings-trigger-btn inline-flex h-9 items-center gap-1.5 rounded-full border border-glass-edge px-4 text-xs font-medium text-foreground hover:bg-glass-strong"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Workspace</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="glass liquid-press settings-trigger-btn inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-glass-edge px-4 text-xs font-medium text-muted-foreground transition-colors hover:text-destructive"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>

          {/* 2. Integrated Two-Pane Account Workspace */}
          <div className="grid grid-cols-1 divide-y divide-glass-edge md:grid-cols-12 md:divide-x md:divide-y-0">
            {/* Left Pane (6 cols tablet / 5 cols desktop): Identity + Connected Pages */}
            <div className="divide-y divide-glass-edge md:col-span-6 lg:col-span-5">
              <div className="p-5 sm:p-6">
                <ProfileCard seamless />
              </div>

              <div className="p-5 sm:p-6">
                <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Connected Pages
                </h2>
                <div className="divide-y divide-glass-edge/60 text-xs">
                  <Link
                    to="/app/page-2"
                    className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-foreground/[0.025]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CloudUpload className="h-4 w-4 shrink-0 text-primary" />
                      <span className="font-semibold text-foreground">Cloudup</span>
                    </div>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {driveConnected ? `${cloudFolderName}/` : "Offline"}
                    </span>
                  </Link>

                  <Link
                    to="/app/page-3"
                    className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-foreground/[0.025]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                      <span className="font-semibold text-foreground">Task</span>
                    </div>
                    <span className="truncate text-[11px] tabular-nums text-muted-foreground">
                      {tasksCount} active
                    </span>
                  </Link>

                  <Link
                    to="/app/page-4"
                    className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-foreground/[0.025]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FolderLock className="h-4 w-4 shrink-0 text-amber-500" />
                      <span className="font-semibold text-foreground">Vault</span>
                    </div>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {vaultHasPass ? vaultFolderName : "Unset"}
                    </span>
                  </Link>

                  <Link
                    to="/app/page-5"
                    className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-foreground/[0.025]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TrendingUp className="h-4 w-4 shrink-0 text-emerald-500" />
                      <span className="font-semibold text-foreground">Track</span>
                    </div>
                    <span className="truncate text-[11px] tabular-nums text-muted-foreground">
                      {trackState.expenses.length} logs
                    </span>
                  </Link>

                  <Link
                    to="/app/page-6"
                    className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:bg-foreground/[0.025]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                      <span className="font-semibold text-foreground">Halo</span>
                    </div>
                    <span className="truncate text-[11px] tabular-nums text-muted-foreground">
                      {haloState.sessions.length} sessions · {haloState.notes.length} notes
                    </span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Right Pane (6 cols tablet / 7 cols desktop): Personal Details + Finance Settings */}
            <div className="divide-y divide-glass-edge md:col-span-6 lg:col-span-7">
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <UserRound className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h2 className="text-base font-medium text-foreground">Personal Details</h2>
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Vault Synced
                  </span>
                </div>

                <form onSubmit={handleSavePersonalDetailsForm} className="mt-4 space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="acc-full-name"
                      className="mb-1 block text-xs font-medium text-muted-foreground"
                    >
                      Full Name
                    </label>
                    <input
                      id="acc-full-name"
                      type="text"
                      value={personalDetails.fullName}
                      onChange={(e) =>
                        setPersonalDetails((p) => ({ ...p, fullName: e.target.value }))
                      }
                      placeholder="Legal name"
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="acc-mobile"
                      className="mb-1 block text-xs font-medium text-muted-foreground"
                    >
                      Mobile Number
                    </label>
                    <input
                      id="acc-mobile"
                      type="tel"
                      value={personalDetails.mobileNumber}
                      onChange={(e) =>
                        setPersonalDetails((p) => ({ ...p, mobileNumber: e.target.value }))
                      }
                      placeholder="+91 98765 43210"
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs tabular-nums outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="acc-personal-email"
                      className="mb-1 block text-xs font-medium text-muted-foreground"
                    >
                      Personal Email
                    </label>
                    <input
                      id="acc-personal-email"
                      type="email"
                      value={personalDetails.personalEmail}
                      onChange={(e) =>
                        setPersonalDetails((p) => ({ ...p, personalEmail: e.target.value }))
                      }
                      placeholder="personal@mail.com"
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="acc-work-email"
                      className="mb-1 block text-xs font-medium text-muted-foreground"
                    >
                      Work Email
                    </label>
                    <input
                      id="acc-work-email"
                      type="email"
                      value={personalDetails.workEmail}
                      onChange={(e) =>
                        setPersonalDetails((p) => ({ ...p, workEmail: e.target.value }))
                      }
                      placeholder="name@company.com"
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="acc-dob"
                      className="mb-1 block text-xs font-medium text-muted-foreground"
                    >
                      Date of Birth
                    </label>
                    <input
                      id="acc-dob"
                      type="date"
                      value={personalDetails.dateOfBirth}
                      onChange={(e) =>
                        setPersonalDetails((p) => ({ ...p, dateOfBirth: e.target.value }))
                      }
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="acc-blood-group"
                      className="mb-1 block text-xs font-medium text-muted-foreground"
                    >
                      Blood Group
                    </label>
                    <input
                      id="acc-blood-group"
                      type="text"
                      value={personalDetails.bloodGroup}
                      onChange={(e) =>
                        setPersonalDetails((p) => ({ ...p, bloodGroup: e.target.value }))
                      }
                      placeholder="O+"
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="acc-emergency"
                      className="mb-1 block text-xs font-medium text-muted-foreground"
                    >
                      Emergency Contact
                    </label>
                    <input
                      id="acc-emergency"
                      type="text"
                      value={personalDetails.emergencyContactName}
                      onChange={(e) =>
                        setPersonalDetails((p) => ({
                          ...p,
                          emergencyContactName: e.target.value,
                        }))
                      }
                      placeholder="Name & number"
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="acc-address"
                      className="mb-1 block text-xs font-medium text-muted-foreground"
                    >
                      Address
                    </label>
                    <input
                      id="acc-address"
                      type="text"
                      value={personalDetails.residentialAddress}
                      onChange={(e) =>
                        setPersonalDetails((p) => ({
                          ...p,
                          residentialAddress: e.target.value,
                        }))
                      }
                      placeholder="Residential address"
                      className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    data-testid="save-personal-details-btn"
                    className="btn-ink liquid-press settings-trigger-btn inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-5 text-xs font-semibold shadow-sm"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Details</span>
                  </button>
                </div>
                </form>
              </div>

              {/* Shifted Finance & Track Controls (Income, Currency, CSV Portability) */}
              <TrackSettingsTab
                settings={trackState.settings}
                profile={trackState.profile}
                onSaveProfile={(next) => handleSaveProfile(next, false)}
                onAutoSyncProfile={(next) => handleSaveProfile(next, true)}
                onSaveSettings={handleSaveSettings}
                onExportCsv={handleExportCsv}
                onImportCsvFile={handleImportCsvFile}
                onRequestClearAll={() => setConfirmBlankOpen(true)}
              />
            </div>
          </div>
        </GlassCard>
      </div>

      <TrackConfirmDialog
        open={confirmBlankOpen}
        onOpenChange={setConfirmBlankOpen}
        title="Clear Track ledger?"
        description="This clears all expenses, investments, and profile details in Track so you can start fresh."
        confirmLabel="Clear Ledger"
        onConfirm={handleStartBlank}
      />
    </main>
  );
}
