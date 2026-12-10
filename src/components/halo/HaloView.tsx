import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import {
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  Edit3,
  FolderLock,
  Pause,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  StickyNote,
  Timer,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/GlassCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import {
  playSettingsLiquidSound,
  triggerSettingsHaptic,
} from "@/components/SettingsControl";
import {
  loadTaskSettings,
  playAlarmSound,
} from "@/components/task-page/alarmAudio";
import {
  animateLiquidModeSwap,
  animateLiquidPill,
} from "@/components/track-page/track-motion";
import { useAuthState } from "@/lib/auth";
import {
  computeHaloWorkspacePulse,
  computeTodayFocusMinutes,
  formatTimerClock,
  loadHaloState,
  saveHaloState,
  type HaloFocusSession,
  type HaloNote,
  type HaloStoreState,
  type HaloTimerMode,
} from "@/lib/halo-store";
import { formatCurrency } from "@/lib/track-tracker";
import { sanitizeUsernameId } from "@/lib/username-id";

const TIMER_MODES: readonly { id: HaloTimerMode; label: string }[] = [
  { id: "focus", label: "Focus" },
  { id: "shortBreak", label: "Short Break" },
  { id: "longBreak", label: "Long Break" },
];

export function HaloView() {
  const { user } = useAuthState();
  const effectiveUid = user?.uid || "local_user";
  const currentUsername = sanitizeUsernameId(
    user?.lumenId || user?.name || user?.email?.split("@")[0] || "user",
  );

  const [haloState, setHaloState] = useState<HaloStoreState>(() => loadHaloState(effectiveUid));
  const [timerMode, setTimerMode] = useState<HaloTimerMode>("focus");
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    () => loadHaloState(effectiveUid).durations.focus * 60,
  );
  const [isRunning, setIsRunning] = useState(false);
  const [focusLabel, setFocusLabel] = useState("");

  // Note composer & filter state
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteSearch, setNoteSearch] = useState("");
  const [pinnedOnly, setPinnedOnly] = useState(false);

  const modePillRef = useRef<HTMLDivElement>(null);
  const modeStageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loaded = loadHaloState(effectiveUid);
    setHaloState(loaded);
    setRemainingSeconds(loaded.durations[timerMode] * 60);
    setIsRunning(false);
  }, [effectiveUid]);

  const updateHaloState = (updater: (prev: HaloStoreState) => HaloStoreState) => {
    setHaloState((prev) => {
      const next = updater(prev);
      saveHaloState(next, effectiveUid);
      return next;
    });
  };

  // Keep pill slider animation synchronized
  const activeModeIndex = TIMER_MODES.findIndex((m) => m.id === timerMode);
  useEffect(() => {
    animateLiquidPill(modePillRef.current, Math.max(0, activeModeIndex), false);
    if (modeStageRef.current) {
      animateLiquidModeSwap(modeStageRef.current, { duration: 0.22, direction: 1 });
    }
  }, [activeModeIndex]);

  const handleSelectMode = (nextMode: HaloTimerMode) => {
    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);
    setIsRunning(false);
    setTimerMode(nextMode);
    setRemainingSeconds(haloState.durations[nextMode] * 60);
  };

  const completeActiveSession = (mode: HaloTimerMode, label: string, durationMin: number) => {
    const taskSettings = loadTaskSettings();
    playAlarmSound(taskSettings.ringtone, taskSettings.volume);
    if (taskSettings.haptics) triggerSettingsHaptic(true);

    const session: HaloFocusSession = {
      id: `halo_ses_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      mode,
      durationMin,
      label: label.trim() || (mode === "focus" ? "Deep Focus" : "Rest Break"),
      completedAt: Date.now(),
    };

    updateHaloState((prev) => ({
      ...prev,
      sessions: [session, ...prev.sessions].slice(0, 40),
    }));

    toast.success(
      mode === "focus"
        ? `Focus session (${durationMin}m) completed!`
        : "Break complete — ready for next session",
    );
  };

  // Countdown tick engine
  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setIsRunning(false);
          completeActiveSession(timerMode, focusLabel, haloState.durations[timerMode]);
          return haloState.durations[timerMode] * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRunning, timerMode, focusLabel, haloState.durations]);

  const handleAdjustDuration = (mins: number) => {
    const safe = Math.max(1, Math.min(timerMode === "focus" ? 120 : 60, Math.round(mins)));
    updateHaloState((prev) => ({
      ...prev,
      durations: { ...prev.durations, [timerMode]: safe },
    }));
    if (!isRunning) {
      setRemainingSeconds(safe * 60);
    }
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const content = noteContent.trim();
    const title = noteTitle.trim();
    if (!content && !title) {
      toast.error("Write a title or note before saving");
      return;
    }

    triggerSettingsHaptic(true);
    playSettingsLiquidSound(true);

    if (editingNoteId) {
      updateHaloState((prev) => ({
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === editingNoteId
            ? { ...n, title: title || "Untitled", content, updatedAt: Date.now() }
            : n,
        ),
      }));
      setEditingNoteId(null);
      toast.success("Note updated");
    } else {
      const nextNote: HaloNote = {
        id: `halo_note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: title || "Quick Note",
        content,
        pinned: false,
        updatedAt: Date.now(),
      };
      updateHaloState((prev) => ({
        ...prev,
        notes: [nextNote, ...prev.notes],
      }));
      toast.success("Note saved");
    }

    setNoteTitle("");
    setNoteContent("");
  };

  const handleTogglePinNote = (id: string) => {
    updateHaloState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));
  };

  const handleDeleteNote = (id: string) => {
    if (editingNoteId === id) {
      setEditingNoteId(null);
      setNoteTitle("");
      setNoteContent("");
    }
    updateHaloState((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
    toast.success("Note deleted");
  };

  const handleStartEditNote = (note: HaloNote) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
  };

  const totalConfiguredSeconds = Math.max(60, haloState.durations[timerMode] * 60);
  const timerProgress = Math.max(
    0,
    Math.min(1, (totalConfiguredSeconds - remainingSeconds) / totalConfiguredSeconds),
  );
  const ringRadius = 64;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - timerProgress);

  const todayFocusMin = useMemo(
    () => computeTodayFocusMinutes(haloState.sessions),
    [haloState.sessions],
  );

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    return [...haloState.notes]
      .filter((n) => {
        if (pinnedOnly && !n.pinned) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [haloState.notes, noteSearch, pinnedOnly]);

  const pulse = useMemo(
    () => computeHaloWorkspacePulse(effectiveUid, currentUsername),
    [effectiveUid, currentUsername],
  );

  return (
    <div
      data-testid="halo-page-root"
      className="glass-scroll relative flex h-full w-full flex-col overflow-y-auto overflow-x-hidden px-3.5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-16 sm:px-6 sm:pt-16 md:px-8 md:pt-16 lg:px-10 lg:pl-20 lg:py-8"
    >
      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-5 pb-6">
        {/* ================================================================= */}
        {/* 1. UNIFIED COMMAND HEADER                                         */}
        {/* ================================================================= */}
        <GlassCard
          variant="panel"
          padding="none"
          className="frost-panel box-lens-open border border-glass-edge p-4 sm:p-5"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Identity */}
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="bg-pearl flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-glass-edge shadow-sm">
                <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                  Halo
                </h1>
              </div>
            </div>

            {/* Real Focus & Notes Triad */}
            <div className="glass grid w-full grid-cols-3 divide-x divide-glass-edge rounded-2xl border border-glass-edge py-2 text-center lg:max-w-[420px]">
              <div className="px-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Focus Today
                </span>
                <strong
                  data-testid="halo-today-focus"
                  className="mt-0.5 block text-sm font-semibold tabular-nums text-foreground"
                >
                  {todayFocusMin}m
                </strong>
              </div>
              <div className="px-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Sessions
                </span>
                <strong
                  data-testid="halo-session-count"
                  className="mt-0.5 block text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300"
                >
                  {haloState.sessions.length}
                </strong>
              </div>
              <div className="px-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Notes
                </span>
                <strong
                  data-testid="halo-note-count"
                  className="mt-0.5 block text-sm font-semibold tabular-nums text-foreground"
                >
                  {haloState.notes.length}
                </strong>
              </div>
            </div>

            {/* Sliding-Pill Timer Mode Selector */}
            <div className="relative inline-grid grid-cols-3 items-center self-start rounded-full border border-glass-edge bg-glass/50 p-1 lg:self-center">
              <div
                ref={modePillRef}
                aria-hidden="true"
                className="btn-ink pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full shadow-sm"
              />
              {TIMER_MODES.map((m) => {
                const active = timerMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectMode(m.id)}
                    className={`settings-trigger-btn relative z-10 cursor-pointer whitespace-nowrap rounded-full px-3 py-1.5 text-center text-xs font-semibold transition-colors ${
                      active
                        ? "text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>
        </GlassCard>

        {/* ================================================================= */}
        {/* 2. 12-COLUMN BENTO WORKSPACE: FOCUS ENGINE + NOTES + PULSE        */}
        {/* ================================================================= */}
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-12">
          {/* Left Rail (5 cols): Interactive Focus Timer & Completed Log */}
          <div className="space-y-5 md:col-span-5">
            <GlassCard
              ref={modeStageRef}
              variant="panel"
              padding="none"
              style={{ "--box-delay": "50ms" } as CSSProperties}
              className="frost-panel box-lens-open space-y-4 border border-glass-edge p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Timer className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h2 className="text-sm font-semibold tracking-tight text-foreground">
                    Focus Timer
                  </h2>
                </div>
                <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                  {haloState.durations[timerMode]} min
                </span>
              </div>

              {/* Liquid Progress Ring & Readout */}
              <div className="flex flex-col items-center justify-center py-2">
                <div className="relative flex h-40 w-40 items-center justify-center">
                  <svg viewBox="0 0 156 156" className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle
                      cx="78"
                      cy="78"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity="0.12"
                      strokeWidth="6"
                    />
                    <circle
                      cx="78"
                      cy="78"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                      className="text-primary transition-all duration-300"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span
                      data-testid="halo-timer-display"
                      className="font-sans text-3xl font-semibold tracking-tight tabular-nums text-foreground"
                    >
                      {formatTimerClock(remainingSeconds)}
                    </span>
                    <span className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      {timerMode === "focus"
                        ? "Focus"
                        : timerMode === "shortBreak"
                          ? "Short Break"
                          : "Long Break"}
                    </span>
                  </div>
                </div>
              </div>

              <Input
                value={focusLabel}
                onChange={(e) => setFocusLabel(e.target.value)}
                placeholder="Session target (e.g. Review sprint)"
                aria-label="Session target"
                className="glass-input h-9 rounded-xl border-glass-edge px-3 text-xs text-foreground"
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                  <span>Duration</span>
                  <span className="tabular-nums font-semibold">
                    {haloState.durations[timerMode]} min
                  </span>
                </div>
                <Slider
                  aria-label="Timer duration minutes"
                  min={timerMode === "focus" ? 5 : 1}
                  max={timerMode === "focus" ? 90 : 45}
                  step={1}
                  disabled={isRunning}
                  value={[haloState.durations[timerMode]]}
                  onValueChange={([v]) => {
                    if (typeof v === "number") handleAdjustDuration(v);
                  }}
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  data-testid="halo-timer-toggle-btn"
                  onClick={() => {
                    triggerSettingsHaptic(true);
                    playSettingsLiquidSound(!isRunning);
                    setIsRunning((r) => !r);
                  }}
                  className="btn-ink liquid-press settings-trigger-btn h-9 flex-1 gap-1.5 rounded-full text-xs font-semibold shadow-sm"
                >
                  {isRunning ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>Start</span>
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setIsRunning(false);
                    setRemainingSeconds(haloState.durations[timerMode] * 60);
                  }}
                  aria-label="Reset timer"
                  title="Reset timer"
                  className="glass settings-trigger-btn h-9 w-9 rounded-full border border-glass-edge p-0 text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  data-testid="halo-complete-session-btn"
                  onClick={() => {
                    setIsRunning(false);
                    completeActiveSession(
                      timerMode,
                      focusLabel,
                      haloState.durations[timerMode],
                    );
                    setRemainingSeconds(haloState.durations[timerMode] * 60);
                  }}
                  aria-label="Log completed session"
                  title="Complete & log session"
                  className="glass settings-trigger-btn h-9 w-9 rounded-full border border-glass-edge p-0 text-emerald-700 dark:text-emerald-300"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </GlassCard>

            {/* Real Focus History Log */}
            <GlassCard
              variant="panel"
              padding="none"
              style={{ "--box-delay": "90ms" } as CSSProperties}
              className="frost-panel box-lens-open space-y-3 border border-glass-edge p-4 sm:p-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Completed Sessions
                </h2>
                {haloState.sessions.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateHaloState((prev) => ({ ...prev, sessions: [] }))
                    }
                    className="text-[11px] font-medium text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    Clear log
                  </button>
                )}
              </div>

              {haloState.sessions.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No focus sessions logged yet.
                </p>
              ) : (
                <div className="glass-scroll max-h-48 space-y-2 overflow-y-auto pr-1">
                  {haloState.sessions.slice(0, 8).map((s) => (
                    <div
                      key={s.id}
                      className="glass flex items-center justify-between gap-2 rounded-xl border border-glass-edge px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="block truncate font-medium text-foreground">
                          {s.label}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(s.completedAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full border border-glass-edge bg-glass/60 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {s.durationMin}m
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </div>

          {/* Right Stage (7 cols): Persistent Quick Notes + Live Workspace Shortcuts */}
          <div className="space-y-5 md:col-span-7">
            <GlassCard
              variant="panel"
              padding="none"
              style={{ "--box-delay": "70ms" } as CSSProperties}
              className="frost-panel box-lens-open space-y-4 border border-glass-edge p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StickyNote className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h2 className="text-sm font-semibold tracking-tight text-foreground">
                    Quick Notes
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <div className="glass flex h-8 items-center gap-1.5 rounded-full border border-glass-edge px-2.5">
                    <Search className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
                    <input
                      type="text"
                      value={noteSearch}
                      onChange={(e) => setNoteSearch(e.target.value)}
                      placeholder="Filter notes..."
                      aria-label="Filter notes"
                      className="w-28 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground sm:w-36"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setPinnedOnly((p) => !p)}
                    className={`settings-trigger-btn inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-xs font-medium ${
                      pinnedOnly
                        ? "btn-ink border-primary"
                        : "glass border-glass-edge text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Pin className="h-3 w-3" aria-hidden="true" />
                    <span>Pinned</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleSaveNote} className="space-y-2.5 rounded-2xl border border-glass-edge bg-glass/30 p-3.5">
                <Input
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note title"
                  aria-label="Note title"
                  className="glass-input h-9 rounded-xl border-glass-edge px-3 text-xs font-semibold text-foreground"
                />
                <Textarea
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write a note, meeting point, or reminder..."
                  aria-label="Note content"
                  className="glass glass-scroll min-h-[88px] w-full resize-none rounded-xl border-glass-edge p-3 text-xs leading-relaxed text-foreground sm:text-sm"
                />
                <div className="flex items-center justify-end gap-2">
                  {editingNoteId && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingNoteId(null);
                        setNoteTitle("");
                        setNoteContent("");
                      }}
                      className="settings-trigger-btn h-8 rounded-full px-3 text-xs"
                    >
                      Cancel
                    </Button>
                  )}
                  <Button
                    type="submit"
                    size="sm"
                    data-testid="halo-save-note-btn"
                    className="btn-ink liquid-press settings-trigger-btn h-8 gap-1.5 rounded-full px-4 text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{editingNoteId ? "Save Note" : "Add Note"}</span>
                  </Button>
                </div>
              </form>

              {filteredNotes.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  {haloState.notes.length === 0
                    ? "No saved notes yet."
                    : "No matching notes."}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {filteredNotes.map((note) => (
                    <div
                      key={note.id}
                      className="glass flex flex-col justify-between gap-2 rounded-2xl border border-glass-edge p-3.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-xs font-semibold text-foreground sm:text-sm">
                            {note.title}
                          </h3>
                          {note.pinned && (
                            <Pin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          )}
                        </div>
                        {note.content && (
                          <p className="line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                            {note.content}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-glass-edge/60 pt-2">
                        <span className="text-[10px] tabular-nums text-muted-foreground">
                          {new Date(note.updatedAt).toLocaleDateString()}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleTogglePinNote(note.id)}
                            aria-label={note.pinned ? "Unpin note" : "Pin note"}
                            className="settings-trigger-btn rounded-lg p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(
                                [note.title, note.content].filter(Boolean).join("\n"),
                              );
                              toast.success("Copied note");
                            }}
                            aria-label="Copy note"
                            className="settings-trigger-btn rounded-lg p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEditNote(note)}
                            aria-label="Edit note"
                            className="settings-trigger-btn rounded-lg p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            aria-label="Delete note"
                            className="settings-trigger-btn rounded-lg p-1 text-muted-foreground hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>

            {/* Real Cross-Workspace Activity Strip */}
            <GlassCard
              variant="panel"
              padding="none"
              style={{ "--box-delay": "110ms" } as CSSProperties}
              className="frost-panel box-lens-open border border-glass-edge p-4"
            >
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Live Workspace Status
              </h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
                <Link
                  to="/app/page-2"
                  className="glass liquid-press flex items-center gap-2.5 rounded-xl border border-glass-edge px-3 py-2.5 hover:bg-glass-strong"
                >
                  <CloudUpload className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block font-semibold text-foreground">Cloudup</span>
                    <span className="block truncate text-[11px] tabular-nums text-muted-foreground">
                      {pulse.cloudupCount} files
                    </span>
                  </div>
                </Link>

                <Link
                  to="/app/page-3"
                  className="glass liquid-press flex items-center gap-2.5 rounded-xl border border-glass-edge px-3 py-2.5 hover:bg-glass-strong"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block font-semibold text-foreground">Task</span>
                    <span className="block truncate text-[11px] tabular-nums text-muted-foreground">
                      {pulse.openTasksCount} open · {pulse.activeAlarmsCount} alarms
                    </span>
                  </div>
                </Link>

                <Link
                  to="/app/page-4"
                  className="glass liquid-press flex items-center gap-2.5 rounded-xl border border-glass-edge px-3 py-2.5 hover:bg-glass-strong"
                >
                  <FolderLock className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block font-semibold text-foreground">Vault</span>
                    <span className="block truncate text-[11px] tabular-nums text-muted-foreground">
                      {pulse.vaultDocsCount} docs
                    </span>
                  </div>
                </Link>

                <Link
                  to="/app/page-5"
                  className="glass liquid-press flex items-center gap-2.5 rounded-xl border border-glass-edge px-3 py-2.5 hover:bg-glass-strong"
                >
                  <TrendingUp className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block font-semibold text-foreground">Track</span>
                    <span className="block truncate text-[11px] tabular-nums text-muted-foreground">
                      {formatCurrency(pulse.monthSpent, pulse.currencySymbol)}
                    </span>
                  </div>
                </Link>
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    </div>
  );
}
