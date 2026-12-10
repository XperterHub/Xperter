export type BuiltInRingtone = "chime" | "beep" | "zen" | "radar";
export type RingtoneType = BuiltInRingtone | `custom:${string}`;

export const BUILTIN_RINGTONES: readonly BuiltInRingtone[] = [
  "chime",
  "beep",
  "zen",
  "radar",
];

export const MAX_CUSTOM_RINGTONE_BYTES = 5 * 1024 * 1024;

export interface CustomRingtoneMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
}

export interface CustomRingtone extends CustomRingtoneMeta {
  dataUrl: string;
}

export interface TaskSettings {
  ringtone: RingtoneType;
  volume: number; // 0 to 1
  defaultAlarmTime: string; // "18:00"
  haptics: boolean;
}

export const DEFAULT_TASK_SETTINGS: TaskSettings = {
  ringtone: "chime",
  volume: 0.8,
  defaultAlarmTime: "18:00",
  haptics: true,
};

const SETTINGS_KEY = "lumen.task.settings.v1";
const CUSTOM_META_KEY = "lumen.task.customRingtones.meta.v1";
const CUSTOM_BLOBS_KEY = "lumen.task.customRingtones.blobs.v1";
const IDB_NAME = "xperter_task_audio";
const IDB_STORE = "ringtones";

const customAudioUrlCache = new Map<string, string>();
let activeCustomAudio: HTMLAudioElement | null = null;

export function isCustomRingtoneId(type: string): type is `custom:${string}` {
  return type.startsWith("custom:");
}

export function extractCustomRingtoneId(type: RingtoneType): string | null {
  return isCustomRingtoneId(type) ? type.slice("custom:".length) : null;
}

export function getRingtoneDisplayName(
  type: RingtoneType,
  customRingtones: CustomRingtoneMeta[],
): string {
  if (!isCustomRingtoneId(type)) {
    return type;
  }
  const id = type.slice("custom:".length);
  const found = customRingtones.find((c) => c.id === id);
  return found?.name || "Custom sound";
}

export function loadTaskSettings(): TaskSettings {
  if (typeof window === "undefined") return DEFAULT_TASK_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_TASK_SETTINGS;
    return { ...DEFAULT_TASK_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_TASK_SETTINGS;
  }
}

export function saveTaskSettings(settings: TaskSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export function loadCustomRingtonesMeta(): CustomRingtoneMeta[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CUSTOM_META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomRingtoneMeta =>
        Boolean(item && typeof item.id === "string" && typeof item.name === "string"),
    );
  } catch {
    return [];
  }
}

function saveCustomRingtonesMeta(list: CustomRingtoneMeta[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CUSTOM_META_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors
  }
}

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window) || !window.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putAudioDataUrl(id: string, dataUrl: string): Promise<void> {
  customAudioUrlCache.set(id, dataUrl);
  const db = await openAudioDb();
  if (db) {
    const stored = await new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(dataUrl, id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
    db.close();
    if (stored) return;
  }

  try {
    const raw = localStorage.getItem(CUSTOM_BLOBS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[id] = dataUrl;
    localStorage.setItem(CUSTOM_BLOBS_KEY, JSON.stringify(map));
  } catch {
    // Keep in-memory cache if storage is restricted
  }
}

async function getAudioDataUrl(id: string): Promise<string | null> {
  const cached = customAudioUrlCache.get(id);
  if (cached) return cached;

  const db = await openAudioDb();
  if (db) {
    const found = await new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(id);
        req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    db.close();
    if (found) {
      customAudioUrlCache.set(id, found);
      return found;
    }
  }

  try {
    const raw = localStorage.getItem(CUSTOM_BLOBS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    const found = map[id];
    if (typeof found === "string" && found) {
      customAudioUrlCache.set(id, found);
      return found;
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

async function removeAudioDataUrl(id: string): Promise<void> {
  customAudioUrlCache.delete(id);
  const db = await openAudioDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    db.close();
  }

  try {
    const raw = localStorage.getItem(CUSTOM_BLOBS_KEY);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, string>;
      delete map[id];
      localStorage.setItem(CUSTOM_BLOBS_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore
  }
}

function readAudioFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === "string" ? reader.result : "";
      if (!res) reject(new Error("Could not read audio file"));
      else resolve(res);
    };
    reader.onerror = () => reject(new Error("Could not read audio file"));
    reader.readAsDataURL(file);
  });
}

function stripFileExtension(fileName: string): string {
  const cleaned = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
  return cleaned.slice(0, 40) || "Custom Alarm";
}

export async function addCustomRingtone(file: File): Promise<CustomRingtone> {
  const isAudioExt = /\.(mp3|wav|ogg|m4a|aac|flac|webm|opus)$/i.test(file.name);
  if (!file.type.startsWith("audio/") && !isAudioExt) {
    throw new Error("Please select an audio file (MP3, WAV, OGG, M4A)");
  }
  if (file.size <= 0) {
    throw new Error("Selected audio file is empty");
  }
  if (file.size > MAX_CUSTOM_RINGTONE_BYTES) {
    throw new Error("Audio file exceeds 5 MB limit");
  }

  const dataUrl = await readAudioFileAsDataUrl(file);
  const id = `tone_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const meta: CustomRingtoneMeta = {
    id,
    name: stripFileExtension(file.name),
    mimeType: file.type || "audio/mpeg",
    sizeBytes: file.size,
    createdAt: Date.now(),
  };

  await putAudioDataUrl(id, dataUrl);
  const nextMeta = [...loadCustomRingtonesMeta(), meta];
  saveCustomRingtonesMeta(nextMeta);

  return { ...meta, dataUrl };
}

export async function deleteCustomRingtone(id: string): Promise<CustomRingtoneMeta[]> {
  const nextMeta = loadCustomRingtonesMeta().filter((item) => item.id !== id);
  saveCustomRingtonesMeta(nextMeta);
  await removeAudioDataUrl(id);
  return nextMeta;
}

export function stopAlarmSound(): void {
  if (activeCustomAudio) {
    try {
      activeCustomAudio.pause();
      activeCustomAudio.currentTime = 0;
    } catch {
      // Ignore cleanup issues
    }
    activeCustomAudio = null;
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playSynthesizedTone(type: BuiltInRingtone, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(Math.max(0.05, Math.min(1, volume)), now);
  masterGain.connect(ctx.destination);

  switch (type) {
    case "beep": {
      [0, 0.16, 0.32].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(idx === 2 ? 1046.5 : 880, now + offset);

        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(2200, now + offset);

        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.12, now + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.1);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);

        osc.start(now + offset);
        osc.stop(now + offset + 0.12);
      });
      break;
    }

    case "zen": {
      [216, 432, 648].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);

        const initGain = idx === 0 ? 0.22 : 0.08 / idx;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(initGain, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(now);
        osc.stop(now + 1.25);
      });
      break;
    }

    case "radar": {
      [0, 0.22].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(1400, now + offset);
        osc.frequency.exponentialRampToValueAtTime(800, now + offset + 0.18);

        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(0.15, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(now + offset);
        osc.stop(now + offset + 0.2);
      });
      break;
    }

    case "chime":
    default: {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.11);

        gain.gain.setValueAtTime(0.001, now + i * 0.11);
        gain.gain.linearRampToValueAtTime(0.12, now + i * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.36);

        osc.connect(gain);
        gain.connect(masterGain);

        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.4);
      });
      break;
    }
  }
}

/**
 * Plays built-in synthesized alarm ringtones or user-uploaded custom audio tones.
 */
export function playAlarmSound(type: RingtoneType = "chime", volume: number = 0.8): void {
  stopAlarmSound();
  const clampedVol = Math.max(0.05, Math.min(1, volume));

  if (isCustomRingtoneId(type)) {
    const customId = type.slice("custom:".length);
    void getAudioDataUrl(customId).then((dataUrl) => {
      if (!dataUrl || typeof Audio === "undefined") {
        playSynthesizedTone("chime", clampedVol);
        return;
      }
      try {
        const audio = new Audio(dataUrl);
        audio.volume = clampedVol;
        activeCustomAudio = audio;
        void audio.play().catch(() => {
          playSynthesizedTone("chime", clampedVol);
        });
      } catch {
        playSynthesizedTone("chime", clampedVol);
      }
    });
    return;
  }

  playSynthesizedTone(type, clampedVol);
}
