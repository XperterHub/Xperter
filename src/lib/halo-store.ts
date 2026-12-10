import { loadSavedTodos } from "@/components/task-page/autoPlanner";
import { loadCloudFiles, loadVaultDocuments } from "@/lib/google-drive-vault";
import {
  computeTrackDashboard,
  getTodayIso,
  loadTrackState,
} from "@/lib/track-tracker";

export type HaloTimerMode = "focus" | "shortBreak" | "longBreak";

export interface HaloFocusSession {
  id: string;
  mode: HaloTimerMode;
  durationMin: number;
  label: string;
  completedAt: number;
}

export interface HaloNote {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  updatedAt: number;
}

export interface HaloStoreState {
  durations: Record<HaloTimerMode, number>;
  sessions: HaloFocusSession[];
  notes: HaloNote[];
}

export interface HaloWorkspacePulse {
  cloudupCount: number;
  openTasksCount: number;
  activeAlarmsCount: number;
  vaultDocsCount: number;
  monthSpent: number;
  currencySymbol: string;
}

const HALO_STORAGE_PREFIX = "lumen.halo.state.v1";

export const DEFAULT_HALO_DURATIONS: Record<HaloTimerMode, number> = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
};

export function getHaloStorageKey(uid?: string | null): string {
  const clean = uid?.trim();
  return clean ? `${HALO_STORAGE_PREFIX}:${clean}` : `${HALO_STORAGE_PREFIX}:local_user`;
}

export function createDefaultHaloState(): HaloStoreState {
  return {
    durations: { ...DEFAULT_HALO_DURATIONS },
    sessions: [],
    notes: [],
  };
}

export function loadHaloState(uid?: string | null): HaloStoreState {
  const fallback = createDefaultHaloState();
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(getHaloStorageKey(uid));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<HaloStoreState>;
    if (!parsed || typeof parsed !== "object") return fallback;

    const durations: Record<HaloTimerMode, number> = {
      focus: clampMinutes(parsed.durations?.focus, 25, 1, 120),
      shortBreak: clampMinutes(parsed.durations?.shortBreak, 5, 1, 60),
      longBreak: clampMinutes(parsed.durations?.longBreak, 15, 1, 60),
    };

    const sessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.filter(
          (s): s is HaloFocusSession =>
            Boolean(
              s &&
                typeof s.id === "string" &&
                typeof s.durationMin === "number" &&
                typeof s.completedAt === "number",
            ),
        )
      : [];

    const notes = Array.isArray(parsed.notes)
      ? parsed.notes.filter(
          (n): n is HaloNote =>
            Boolean(
              n &&
                typeof n.id === "string" &&
                typeof n.content === "string" &&
                typeof n.updatedAt === "number",
            ),
        )
      : [];

    return { durations, sessions, notes };
  } catch {
    return fallback;
  }
}

export function saveHaloState(state: HaloStoreState, uid?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getHaloStorageKey(uid), JSON.stringify(state));
  } catch {
    // Ignore storage quota restrictions
  }
}

function clampMinutes(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function computeTodayFocusMinutes(sessions: HaloFocusSession[], nowMs = Date.now()): number {
  const today = new Date(nowMs);
  const startOfDay = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  ).getTime();
  return sessions.reduce(
    (sum, s) =>
      s.mode === "focus" && s.completedAt >= startOfDay ? sum + Math.max(0, s.durationMin) : sum,
    0,
  );
}

export function computeHaloWorkspacePulse(
  uid: string,
  username: string,
): HaloWorkspacePulse {
  const cloudupCount = loadCloudFiles(uid).length;
  const todos = loadSavedTodos();
  const openTasksCount = todos.filter((t) => !t.completed).length;
  const activeAlarmsCount = todos.filter((t) => !t.completed && t.alarmEnabled).length;
  const vaultDocsCount = loadVaultDocuments(uid, username).length;
  const trackState = loadTrackState();
  const snap = computeTrackDashboard(trackState, getTodayIso());

  return {
    cloudupCount,
    openTasksCount,
    activeAlarmsCount,
    vaultDocsCount,
    monthSpent: snap.monthSpent,
    currencySymbol: trackState.settings.currencySymbol || "₹",
  };
}
