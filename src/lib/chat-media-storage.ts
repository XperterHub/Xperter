import {
  formatFileSize,
  getCustomCloudFolderName,
  getDriveAccessToken,
  isDriveConnected,
  uploadGenericFileToGoogleDrive,
} from "@/lib/google-drive-vault";

export type ChatMediaKind = "image" | "video" | "audio" | "voice" | "document";
export type ChatMediaStorageTarget = "google_drive" | "local_device";

export interface StoredChatMediaMetadata {
  mediaId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  sizeFormatted: string;
  kind: ChatMediaKind;
  storageTarget: ChatMediaStorageTarget;
  driveFileId?: string;
  webViewLink?: string;
  folderPath?: string;
  createdAtIso: string;
}

export interface StoredChatMediaResult extends StoredChatMediaMetadata {
  url: string;
  isImage: boolean;
}

export interface ResolvedChatMediaPlayback {
  src: string | null;
  mimeType: string;
  storageTarget: ChatMediaStorageTarget;
  driveFileId?: string;
  webViewLink?: string;
  needsDriveAuth?: boolean;
}

const CHAT_MEDIA_DB_NAME = "xperter_chat_media_v1";
const CHAT_MEDIA_STORE = "media_blobs";
const LOCAL_SCHEME_PREFIX = "xperter-local://";

const memoryBlobCache = new Map<string, Blob>();
const objectUrlCache = new Map<string, string>();

/**
 * Detects whether the website is built / running inside a packaged or installed app shell
 * (Electron, Capacitor, Tauri, Android/iOS WebView, or installed PWA standalone window).
 * In app builds, all chat assets stay stored directly on the local device.
 */
export function detectIsAppBuildRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  const nav = typeof navigator !== "undefined" ? (navigator as unknown as Record<string, unknown>) : undefined;

  if (Boolean(w["Capacitor"]) || Boolean(w["__TAURI__"]) || Boolean(w["electronAPI"]) || Boolean(w["ReactNativeWebView"])) {
    return true;
  }

  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/\bElectron\b/i.test(ua)) {
    return true;
  }

  if (nav && nav["standalone"] === true) {
    return true;
  }

  try {
    if (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) {
      return true;
    }
  } catch {
    // Ignore matchMedia errors in headless environments
  }

  return false;
}

export function getActiveMediaStorageMode(): {
  isAppBuild: boolean;
  driveLinked: boolean;
  target: ChatMediaStorageTarget;
} {
  const isAppBuild = detectIsAppBuildRuntime();
  const driveLinked = isDriveConnected();
  return {
    isAppBuild,
    driveLinked,
    target: !isAppBuild && driveLinked ? "google_drive" : "local_device",
  };
}

export function detectChatMediaKind(fileName: string, mimeType: string, isVoiceNote = false): ChatMediaKind {
  if (isVoiceNote) return "voice";
  const mime = (mimeType || "").toLowerCase();
  const ext = (fileName.split(".").pop() || "").toLowerCase();
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "heic", "svg"].includes(ext)) {
    return "image";
  }
  if (mime.startsWith("video/") || ["mp4", "webm", "mov", "mkv", "avi", "m4v", "3gp"].includes(ext)) {
    return "video";
  }
  if (mime.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a", "aac", "opus", "flac", "weba"].includes(ext)) {
    return "audio";
  }
  return "document";
}

function openChatMediaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(CHAT_MEDIA_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(CHAT_MEDIA_STORE)) {
          db.createObjectStore(CHAT_MEDIA_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveChatMediaBlobToDevice(mediaId: string, blob: Blob): Promise<void> {
  if (!mediaId) return;
  memoryBlobCache.set(mediaId, blob);
  const db = await openChatMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(CHAT_MEDIA_STORE, "readwrite");
      tx.objectStore(CHAT_MEDIA_STORE).put(blob, mediaId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadChatMediaBlobFromDevice(mediaId: string): Promise<Blob | null> {
  if (!mediaId) return null;
  const cached = memoryBlobCache.get(mediaId);
  if (cached) return cached;

  const db = await openChatMediaDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(CHAT_MEDIA_STORE, "readonly");
      const req = tx.objectStore(CHAT_MEDIA_STORE).get(mediaId);
      req.onsuccess = () => {
        const res = req.result instanceof Blob ? req.result : null;
        if (res) memoryBlobCache.set(mediaId, res);
        db.close();
        resolve(res);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export function buildChatMediaUri(params: {
  mediaId: string;
  mimeType: string;
  driveFileId?: string;
  webViewLink?: string;
  kind: ChatMediaKind;
}): string {
  const qs = new URLSearchParams();
  if (params.mimeType) qs.set("mime", params.mimeType);
  qs.set("kind", params.kind);
  qs.set("xm", params.mediaId);

  if (params.driveFileId) {
    const base =
      params.webViewLink && params.webViewLink.startsWith("https://drive.google.com/")
        ? params.webViewLink.split("?")[0]
        : `https://drive.google.com/file/d/${params.driveFileId}/view`;
    return `${base}?${qs.toString()}`;
  }

  return `${LOCAL_SCHEME_PREFIX}${params.mediaId}?${qs.toString()}`;
}

export function parseChatMediaUri(rawUrl?: string | null): {
  isInline: boolean;
  mediaId?: string;
  driveFileId?: string;
  webViewLink?: string;
  mimeType?: string;
  kind?: ChatMediaKind;
} {
  const url = (rawUrl || "").trim();
  if (!url) return { isInline: false };

  if (url.startsWith("data:") || url.startsWith("blob:")) {
    const semi = url.indexOf(";");
    const mimeType = url.startsWith("data:") && semi > 5 ? url.slice(5, semi) : undefined;
    return {
      isInline: true,
      ...(mimeType ? { mimeType } : {}),
    };
  }

  if (url.startsWith(LOCAL_SCHEME_PREFIX)) {
    const withoutPrefix = url.slice(LOCAL_SCHEME_PREFIX.length);
    const [idPart, queryPart] = withoutPrefix.split("?");
    const params = new URLSearchParams(queryPart || "");
    const mimeType = params.get("mime") || undefined;
    const kind = (params.get("kind") as ChatMediaKind | null) || undefined;
    const mediaId = params.get("xm") || idPart || undefined;
    return {
      isInline: false,
      ...(mediaId ? { mediaId } : {}),
      ...(mimeType ? { mimeType } : {}),
      ...(kind ? { kind } : {}),
    };
  }

  const driveMatch = url.match(/https:\/\/drive\.google\.com\/file\/d\/([^/?#]+)/i);
  if (driveMatch && driveMatch[1]) {
    const driveFileId = driveMatch[1];
    const qIdx = url.indexOf("?");
    const params = new URLSearchParams(qIdx >= 0 ? url.slice(qIdx + 1) : "");
    const mediaId = params.get("xm") || `drv_${driveFileId}`;
    const mimeType = params.get("mime") || undefined;
    const kind = (params.get("kind") as ChatMediaKind | null) || undefined;
    return {
      isInline: false,
      mediaId,
      driveFileId,
      webViewLink: `https://drive.google.com/file/d/${driveFileId}/view`,
      ...(mimeType ? { mimeType } : {}),
      ...(kind ? { kind } : {}),
    };
  }

  return { isInline: true };
}

function getOrCreateObjectUrl(cacheKey: string, blob: Blob): string {
  const existing = objectUrlCache.get(cacheKey);
  if (existing) return existing;
  if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    const created = URL.createObjectURL(blob);
    objectUrlCache.set(cacheKey, created);
    return created;
  }
  return "";
}

/**
 * Persists a chat asset (image, video, audio, voice note, document) either:
 * - directly to the user's Google Drive account storage (when running on web with Drive linked), OR
 * - to local device storage (IndexedDB) when packaged as an app build or running locally offline.
 */
export async function storeChatMediaAsset(params: {
  fileOrBlob: File | Blob;
  fileName: string;
  mimeType: string;
  uid: string;
  isVoiceNote?: boolean;
  onProgress?: (percent: number) => void;
}): Promise<StoredChatMediaResult> {
  const cleanName = (params.fileName || "attachment").trim() || "attachment";
  const resolvedMime = params.mimeType || params.fileOrBlob.type || "application/octet-stream";
  const kind = detectChatMediaKind(cleanName, resolvedMime, Boolean(params.isVoiceNote));
  const sizeFormatted = formatFileSize(params.fileOrBlob.size);
  const mediaId = `xm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Always cache local binary blob on device for instantaneous zero-latency playback
  await saveChatMediaBlobToDevice(mediaId, params.fileOrBlob);
  getOrCreateObjectUrl(mediaId, params.fileOrBlob);

  const storageMode = getActiveMediaStorageMode();
  let driveFileId: string | undefined;
  let webViewLink: string | undefined;
  let folderPath: string | undefined;
  let storageTarget: ChatMediaStorageTarget = "local_device";

  if (storageMode.target === "google_drive") {
    const token = getDriveAccessToken();
    if (token) {
      try {
        const fileForDrive =
          params.fileOrBlob instanceof File
            ? params.fileOrBlob
            : new File([params.fileOrBlob], cleanName, { type: resolvedMime });
        const customRoot = getCustomCloudFolderName(params.uid);
        const categoryOverride =
          kind === "image"
            ? "Pictures"
            : kind === "video"
              ? "Videos"
              : kind === "audio" || kind === "voice"
                ? "Audio"
                : undefined;
        const uploaded = await uploadGenericFileToGoogleDrive({
          file: fileForDrive,
          accessToken: token,
          userKey: params.uid,
          customRootFolderName: customRoot,
          ...(categoryOverride ? { category: categoryOverride } : {}),
          ...(params.onProgress ? { onProgress: params.onProgress } : {}),
        });
        driveFileId = uploaded.driveFileId;
        webViewLink =
          uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.driveFileId}/view`;
        folderPath = uploaded.folderPath;
        storageTarget = "google_drive";
        await saveChatMediaBlobToDevice(`drv_${driveFileId}`, params.fileOrBlob);
      } catch (err) {
        console.warn("Chat asset Drive upload fell back to local device storage:", err);
      }
    }
  }

  const url = buildChatMediaUri({
    mediaId,
    mimeType: resolvedMime,
    kind,
    ...(driveFileId ? { driveFileId } : {}),
    ...(webViewLink ? { webViewLink } : {}),
  });

  return {
    mediaId,
    url,
    name: cleanName,
    mimeType: resolvedMime,
    sizeBytes: params.fileOrBlob.size,
    sizeFormatted,
    kind,
    isImage: kind === "image",
    storageTarget,
    ...(driveFileId ? { driveFileId } : {}),
    ...(webViewLink ? { webViewLink } : {}),
    ...(folderPath ? { folderPath } : {}),
    createdAtIso: new Date().toISOString(),
  };
}

/**
 * Resolves any stored chat URI (`data:`, `xperter-local://`, or Google Drive link)
 * into a playable browser `src` (downloading from Google Drive on demand if missing locally).
 */
export async function resolveChatMediaPlayback(
  rawUrl?: string | null,
  fallbackMime = "application/octet-stream",
): Promise<ResolvedChatMediaPlayback> {
  const parsed = parseChatMediaUri(rawUrl);
  const mimeType = parsed.mimeType || fallbackMime;

  if (parsed.isInline) {
    return {
      src: rawUrl || null,
      mimeType,
      storageTarget: "local_device",
    };
  }

  const localCandidates = [parsed.mediaId, parsed.driveFileId ? `drv_${parsed.driveFileId}` : undefined].filter(
    Boolean,
  ) as string[];

  for (const key of localCandidates) {
    const blob = await loadChatMediaBlobFromDevice(key);
    if (blob) {
      const objectUrl = getOrCreateObjectUrl(key, blob);
      return {
        src: objectUrl,
        mimeType: blob.type || mimeType,
        storageTarget: parsed.driveFileId ? "google_drive" : "local_device",
        ...(parsed.driveFileId ? { driveFileId: parsed.driveFileId } : {}),
        ...(parsed.webViewLink ? { webViewLink: parsed.webViewLink } : {}),
      };
    }
  }

  if (parsed.driveFileId) {
    const token = getDriveAccessToken();
    if (!token) {
      return {
        src: null,
        mimeType,
        storageTarget: "google_drive",
        driveFileId: parsed.driveFileId,
        needsDriveAuth: true,
        ...(parsed.webViewLink ? { webViewLink: parsed.webViewLink } : {}),
      };
    }
    try {
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${parsed.driveFileId}?alt=media`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (res.ok) {
        const fetchedBlob = await res.blob();
        const key = parsed.mediaId || `drv_${parsed.driveFileId}`;
        await saveChatMediaBlobToDevice(key, fetchedBlob);
        const objectUrl = getOrCreateObjectUrl(key, fetchedBlob);
        return {
          src: objectUrl,
          mimeType: fetchedBlob.type || mimeType,
          storageTarget: "google_drive",
          driveFileId: parsed.driveFileId,
          ...(parsed.webViewLink ? { webViewLink: parsed.webViewLink } : {}),
        };
      }
    } catch {
      // Fallback cleanly to Drive web link
    }

    return {
      src: null,
      mimeType,
      storageTarget: "google_drive",
      driveFileId: parsed.driveFileId,
      needsDriveAuth: true,
      ...(parsed.webViewLink ? { webViewLink: parsed.webViewLink } : {}),
    };
  }

  return {
    src: null,
    mimeType,
    storageTarget: "local_device",
  };
}
