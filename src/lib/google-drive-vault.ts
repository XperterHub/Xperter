import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
  formatVaultDocumentFileName,
  formatVaultFolderName,
  VAULT_DOCUMENT_TYPES,
  type VaultDocKey,
} from "@/lib/username-id";
import {
  classifyFile,
  getXperterFolderCache,
  initializeXperterDriveHierarchy,
  saveXperterFolderCache,
  uploadClassifiedFileToXperter,
  XPERTER_ROOT_FOLDER_NAME,
  type DocumentSubfolder,
  type FileClassificationResult,
  type XperterCategory,
  type XperterFolderCache,
} from "@/lib/xperter-drive-organizer";

export const GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const DRIVE_AUTH_STORAGE_KEY = "xperter.drive.auth";
export const DRIVE_CONNECTED_FLAG_KEY = "xperter.drive.connected";
export const DRIVE_EMAIL_KEY = "xperter.drive.email";

const inMemoryStore = new Map<string, string>();
const memoryStorage: Storage = {
  getItem: (key: string) => inMemoryStore.get(key) ?? null,
  setItem: (key: string, val: string) => {
    inMemoryStore.set(key, String(val));
  },
  removeItem: (key: string) => {
    inMemoryStore.delete(key);
  },
  clear: () => {
    inMemoryStore.clear();
  },
  key: (index: number) => Array.from(inMemoryStore.keys())[index] ?? null,
  get length() {
    return inMemoryStore.size;
  },
};

function getSafeLocalStorage(): Storage {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {}
  try {
    if (typeof globalThis !== "undefined" && (globalThis as any).localStorage) {
      return (globalThis as any).localStorage as Storage;
    }
  } catch {}
  return memoryStorage;
}

let cachedDriveAccessToken: string | null = null;
let cachedDriveUserEmail: string | null = null;

export function isDriveConnected(): boolean {
  return Boolean(getDriveAccessToken());
}

export function getDriveAccessToken(): string | null {
  if (cachedDriveAccessToken) {
    return cachedDriveAccessToken;
  }
  // Restore persisted Google Drive session from safe storage across reloads
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      const raw = storage.getItem(DRIVE_AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.accessToken) {
          cachedDriveAccessToken = parsed.accessToken;
          if (parsed.email && !cachedDriveUserEmail) {
            cachedDriveUserEmail = parsed.email;
          }
          return cachedDriveAccessToken;
        }
      }
    } catch {
      // Ignore parse errors
    }
  }
  return null;
}

export function getDriveConnectedEmail(): string | null {
  if (cachedDriveUserEmail) {
    return cachedDriveUserEmail;
  }
  // Try restoring from storage
  getDriveAccessToken();
  if (cachedDriveUserEmail) {
    return cachedDriveUserEmail;
  }
  const storage = getSafeLocalStorage();
  try {
    const savedEmail = storage.getItem(DRIVE_EMAIL_KEY);
    if (savedEmail) {
      cachedDriveUserEmail = savedEmail;
      return savedEmail;
    }
  } catch {}
  return auth.currentUser?.email || null;
}

export function setDriveAccessTokenInMemory(token: string | null, email?: string | null) {
  cachedDriveAccessToken = token;
  if (email !== undefined) {
    cachedDriveUserEmail = email;
  }
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      if (token) {
        storage.setItem(
          DRIVE_AUTH_STORAGE_KEY,
          JSON.stringify({
            accessToken: token,
            email: email || cachedDriveUserEmail || null,
            savedAt: Date.now(),
          }),
        );
        storage.setItem(DRIVE_CONNECTED_FLAG_KEY, "true");
        if (email || cachedDriveUserEmail) {
          storage.setItem(DRIVE_EMAIL_KEY, email || cachedDriveUserEmail || "");
        }
      } else {
        storage.removeItem(DRIVE_AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }
}

export function disconnectGoogleDrive(): void {
  cachedDriveAccessToken = null;
  cachedDriveUserEmail = null;
  const storage = getSafeLocalStorage();
  if (storage) {
    try {
      storage.removeItem(DRIVE_AUTH_STORAGE_KEY);
      storage.removeItem(DRIVE_CONNECTED_FLAG_KEY);
      storage.removeItem(DRIVE_EMAIL_KEY);
    } catch {}
  }
}

export interface StoredVaultDocument {
  id: string;
  docKey: VaultDocKey;
  label: string;
  customTitle?: string;
  renamedFileName: string;
  baseFileName: string;
  originalFileName: string;
  driveFolderName: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  mimeType: string;
  sizeBytes: number;
  sizeFormatted: string;
  dataUrl: string;
  documentNumber: string;
  holderName: string;
  issueDate?: string;
  expiryDate?: string;
  notes?: string;
  uploadedAtIso: string;
  syncedToDrive: boolean;
}

export interface PersonalDetailsRecord {
  fullName: string;
  mobileNumber: string;
  personalEmail: string;
  workEmail: string;
  dateOfBirth: string;
  bloodGroup: string;
  gender: string;
  nationality: string;
  emergencyContactName: string;
  emergencyContactRelation: string;
  residentialAddress: string;
  updatedAtIso: string;
}

export const DEFAULT_PERSONAL_DETAILS: PersonalDetailsRecord = {
  fullName: "",
  mobileNumber: "",
  personalEmail: "",
  workEmail: "",
  dateOfBirth: "",
  bloodGroup: "O+",
  gender: "",
  nationality: "Indian",
  emergencyContactName: "",
  emergencyContactRelation: "",
  residentialAddress: "",
  updatedAtIso: "",
};

const VAULT_PASS_PREFIX = "lumen.vault.passhash.";
const VAULT_DOCS_PREFIX = "lumen.vault.docs.";
const VAULT_DETAILS_PREFIX = "lumen.vault.details.";

export function hashVaultSecret(rawPassword: string): string {
  const clean = rawPassword.trim();
  let h1 = 0xdeadbeef ^ clean.length;
  let h2 = 0x41c6ce57 ^ clean.length;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `vlt_${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0).toString(16).padStart(8, "0")}`;
}


export function hasVaultPassword(userKey: string): boolean {
  const storage = getSafeLocalStorage();
  if (!storage) return false;
  try {
    return Boolean(storage.getItem(`${VAULT_PASS_PREFIX}${userKey}`));
  } catch {
    return false;
  }
}

export function setVaultPassword(userKey: string, newPassword: string): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  const hash = hashVaultSecret(newPassword);
  try {
    storage.setItem(`${VAULT_PASS_PREFIX}${userKey}`, hash);
  } catch {
    // Ignore storage errors
  }
}

export function verifyVaultPassword(userKey: string, candidatePassword: string): boolean {
  const storage = getSafeLocalStorage();
  if (!storage) return false;
  try {
    const stored = storage.getItem(`${VAULT_PASS_PREFIX}${userKey}`);
    if (!stored) return false;
    return stored === hashVaultSecret(candidatePassword);
  } catch {
    return false;
  }
}

export function loadVaultDocuments(userKey: string, username: string): StoredVaultDocument[] {
  const storage = getSafeLocalStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(`${VAULT_DOCS_PREFIX}${userKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredVaultDocument[];
    if (!Array.isArray(parsed)) return [];
    const folderName = formatVaultFolderName(username);
    return parsed.map((docItem) => {
      const renamed = formatVaultDocumentFileName(
        username,
        docItem.docKey,
        docItem.originalFileName || docItem.renamedFileName,
        docItem.customTitle,
      );
      return {
        ...docItem,
        driveFolderName: folderName,
        baseFileName: renamed.baseName,
        renamedFileName: renamed.fullFileName,
      };
    });
  } catch {
    return [];
  }
}

export function saveVaultDocuments(userKey: string, docs: StoredVaultDocument[]): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  try {
    storage.setItem(`${VAULT_DOCS_PREFIX}${userKey}`, JSON.stringify(docs));
  } catch {
    // Ignore quota errors
  }
}

export function loadPersonalDetails(
  userKey: string,
  fallbackName = "",
  fallbackEmail = "",
): PersonalDetailsRecord {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return {
      ...DEFAULT_PERSONAL_DETAILS,
      fullName: fallbackName,
      personalEmail: fallbackEmail,
    };
  }
  try {
    const raw = storage.getItem(`${VAULT_DETAILS_PREFIX}${userKey}`);
    if (!raw) {
      return {
        ...DEFAULT_PERSONAL_DETAILS,
        fullName: fallbackName,
        personalEmail: fallbackEmail,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersonalDetailsRecord>;
    return {
      ...DEFAULT_PERSONAL_DETAILS,
      ...parsed,
      fullName: parsed.fullName || fallbackName,
      personalEmail: parsed.personalEmail || fallbackEmail,
    };
  } catch {
    return {
      ...DEFAULT_PERSONAL_DETAILS,
      fullName: fallbackName,
      personalEmail: fallbackEmail,
    };
  }
}

export function savePersonalDetails(
  userKey: string,
  details: PersonalDetailsRecord,
): void {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  const payload: PersonalDetailsRecord = {
    ...DEFAULT_PERSONAL_DETAILS,
    ...details,
    updatedAtIso: new Date().toISOString(),
  };
  try {
    storage.setItem(`${VAULT_DETAILS_PREFIX}${userKey}`, JSON.stringify(payload));
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(
        new CustomEvent("xperter-master-profile-updated", {
          detail: { userKey, details: payload },
        }),
      );
    }
  } catch {
    // Ignore storage errors
  }
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes < 1024 * 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  return `${(bytes / (1024 * 1024 * 1024 * 1024)).toFixed(2)} TB`;
}

export function formatStorageQuotaBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const KB = 1024;
  const MB = KB * 1024;
  const GB = MB * 1024;
  const TB = GB * 1024;
  if (bytes < MB) return `${Math.max(1, Math.round(bytes / KB))} KB`;
  if (bytes < GB) return `${(bytes / MB).toFixed(1)} MB`;
  if (bytes < TB) return `${(bytes / GB).toFixed(1)} GB`;
  return `${(bytes / TB).toFixed(2)} TB`;
}

export interface GoogleDriveStorageQuota {
  limitBytes: number | null;
  usageBytes: number;
  usageInDriveBytes: number;
  usageInDriveTrashBytes: number;
  freeBytes: number | null;
  percentUsed: number | null;
  isUnlimited: boolean;
  userEmail?: string;
  displayName?: string;
  fetchedAtIso: string;
}

/**
 * Fetches authentic Google Drive storage quota from `drive/v3/about?fields=storageQuota,user`.
 */
export async function fetchGoogleDriveStorageQuota(
  accessToken?: string,
): Promise<GoogleDriveStorageQuota> {
  const token = accessToken || getDriveAccessToken();
  if (!token) {
    throw new Error("Not connected to Google Drive. Click Sync to authenticate.");
  }

  const res = await fetch(
    "https://www.googleapis.com/drive/v3/about?fields=storageQuota,user",
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  if (res.status === 401 || res.status === 403) {
    disconnectGoogleDrive();
    throw new Error("Google Drive session expired. Please click Sync to reconnect.");
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Failed to fetch Drive storage quota (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    storageQuota?: {
      limit?: string;
      usage?: string;
      usageInDrive?: string;
      usageInDriveTrash?: string;
    };
    user?: {
      emailAddress?: string;
      displayName?: string;
    };
  };

  const quota = data.storageQuota || {};
  const limitNum = quota.limit ? Number(quota.limit) : NaN;
  const limitBytes = Number.isFinite(limitNum) && limitNum > 0 ? limitNum : null;
  const usageBytes = Math.max(0, Number(quota.usage ?? 0) || 0);
  const usageInDriveBytes = Math.max(0, Number(quota.usageInDrive ?? 0) || 0);
  const usageInDriveTrashBytes = Math.max(0, Number(quota.usageInDriveTrash ?? 0) || 0);
  const freeBytes = limitBytes !== null ? Math.max(0, limitBytes - usageBytes) : null;
  const percentUsed =
    limitBytes !== null && limitBytes > 0
      ? Math.min(100, Math.round((usageBytes / limitBytes) * 1000) / 10)
      : null;

  if (data.user?.emailAddress) {
    setDriveAccessTokenInMemory(token, data.user.emailAddress);
  }

  return {
    limitBytes,
    usageBytes,
    usageInDriveBytes,
    usageInDriveTrashBytes,
    freeBytes,
    percentUsed,
    isUnlimited: limitBytes === null,
    userEmail: data.user?.emailAddress,
    displayName: data.user?.displayName,
    fetchedAtIso: new Date().toISOString(),
  };
}

/**
 * Fetches real non-folder files accessible via the connected Google Drive OAuth session.
 */
export async function fetchGoogleDriveTrackedFiles(params?: {
  accessToken?: string;
  pageSize?: number;
  rootFolderName?: string;
}): Promise<CloudUploadedItem[]> {
  const token = params?.accessToken || getDriveAccessToken();
  if (!token) return [];

  const pageSize = Math.min(500, Math.max(10, params?.pageSize ?? 200));
  const q = encodeURIComponent(
    "trashed = false and mimeType != 'application/vnd.google-apps.folder'",
  );

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,size,webViewLink,createdTime,modifiedTime,parents,description)&orderBy=modifiedTime%20desc&pageSize=${pageSize}&spaces=drive`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  if (res.status === 401 || res.status === 403) {
    disconnectGoogleDrive();
    throw new Error("Google Drive session expired. Please click Sync to reconnect.");
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Failed to fetch Drive files (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType?: string;
      size?: string;
      webViewLink?: string;
      createdTime?: string;
      modifiedTime?: string;
    }>;
  };

  const rootName = params?.rootFolderName || XPERTER_ROOT_FOLDER_NAME;
  return (data.files || []).map((f) => {
    const sizeBytes = Number(f.size ?? 0) || 0;
    const classified = classifyFile(f.name, f.mimeType);
    return {
      id: f.id,
      name: f.name,
      sizeBytes,
      sizeFormatted: formatFileSize(sizeBytes),
      mimeType: f.mimeType || "application/octet-stream",
      folderName: classified.documentSubfolder || classified.category,
      folderPath: `${rootName}/${classified.category}${
        classified.documentSubfolder ? `/${classified.documentSubfolder}` : ""
      }`,
      category: classified.category,
      documentSubfolder: classified.documentSubfolder,
      driveFileId: f.id,
      webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
      uploadedAtIso: f.modifiedTime || f.createdTime || new Date().toISOString(),
      syncedToDrive: true,
    };
  });
}

/**
 * Connects the user's Google account with the `https://www.googleapis.com/auth/drive.file` scope
 * and caches the OAuth access token in memory.
 */
export async function connectGoogleAccountForDrive(
  userKey?: string,
  rootFolderName?: string,
): Promise<{
  accessToken: string;
  email: string;
  displayName: string;
  photoURL: string;
  folderCache?: XperterFolderCache;
}> {
  const provider = new GoogleAuthProvider();
  provider.addScope(GOOGLE_DRIVE_SCOPE);

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken || null;

  if (!token) {
    throw new Error("Google Drive access permission was not granted. Please approve Google Drive access.");
  }

  setDriveAccessTokenInMemory(token, result.user.email || null);

  let folderCache: XperterFolderCache | undefined;
  try {
    const key = userKey || result.user.email || result.user.uid || "default";
    folderCache = await initializeXperterDriveHierarchy({
      userKey: key,
      accessToken: token,
      rootFolderName,
    });
  } catch (err) {
    console.warn("Failed to initialize Xperter drive hierarchy on connect:", err);
  }

  return {
    accessToken: token,
    email: result.user.email || "",
    displayName: result.user.displayName || "",
    photoURL: result.user.photoURL || "",
    folderCache,
  };
}

/**
 * Finds or creates the `<username>_doc` or custom named folder in the user's Google Drive.
 */
export async function ensureDriveUserDocFolder(
  username: string,
  accessToken: string = cachedDriveAccessToken || "",
  customFolderName?: string,
): Promise<{ folderId: string; folderName: string }> {
  const folderName = customFolderName?.trim() || formatVaultFolderName(username);
  if (!accessToken) {
    throw new Error("Not connected to Google Drive. Please sign in with Google first.");
  }

  const escapedName = folderName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.folder' and name = '${escapedName}' and trashed = false`,
  );

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&spaces=drive`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (searchRes.status === 401 || searchRes.status === 403) {
    cachedDriveAccessToken = null;
    const storage = getSafeLocalStorage();
    try {
      storage.removeItem(DRIVE_AUTH_STORAGE_KEY);
    } catch {}
    throw new Error("Google Drive session expired. Please click Sync to refresh.");
  }

  if (!searchRes.ok) {
    const errText = await searchRes.text().catch(() => "");
    throw new Error(`Failed to query Google Drive folder (${searchRes.status}): ${errText}`);
  }

  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string }>;
  };

  if (searchData.files && searchData.files.length > 0 && searchData.files[0]) {
    return {
      folderId: searchData.files[0].id,
      folderName: searchData.files[0].name,
    };
  }

  // Create `<username>_doc` folder in Google Drive
  const createRes = await fetch("https://www.googleapis.com/drive/v3/files?fields=id,name", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
      description: `Xperter Personal Document Vault folder (${folderName})`,
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => "");
    throw new Error(`Could not create folder ${folderName} in Google Drive: ${errText}`);
  }

  const created = (await createRes.json()) as { id: string; name: string };
  return {
    folderId: created.id,
    folderName: created.name || folderName,
  };
}

/**
 * Uploads a document to the `<username>_doc` folder in Google Drive, automatically renaming
 * the file to `<username>_<doctype>.<ext>` (e.g., `nagaraj_voterd.pdf`, `nagaraj_aadharcard.png`).
 */
export async function uploadVaultDocumentToGoogleDrive(params: {
  username: string;
  docKey: VaultDocKey;
  customTitle?: string;
  file: File;
  existingDriveFileId?: string;
  accessToken?: string;
}): Promise<{
  driveFileId: string;
  driveFolderName: string;
  renamedFileName: string;
  baseFileName: string;
  webViewLink?: string;
}> {
  const token = params.accessToken || cachedDriveAccessToken;
  if (!token) {
    throw new Error("Connect your Google Account to store documents in Google Drive.");
  }

  const { folderId, folderName } = await ensureDriveUserDocFolder(params.username, token);
  const { baseName, fullFileName } = formatVaultDocumentFileName(
    params.username,
    params.docKey,
    params.file.name,
    params.customTitle,
  );

  // If replacing an existing Drive file, delete the old file first
  if (params.existingDriveFileId) {
    try {
      await fetch(`https://www.googleapis.com/drive/v3/files/${params.existingDriveFileId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Ignore if already removed
    }
  }

  const def = VAULT_DOCUMENT_TYPES.find((d) => d.key === params.docKey);
  const metadata = {
    name: fullFileName,
    parents: [folderId],
    description: `${def?.label || "Personal Document"} (${baseName}) stored via Xperter Profile Vault`,
  };

  const form = new FormData();
  form.append(
    "metadata",
    new Blob([JSON.stringify(metadata)], { type: "application/json" }),
  );
  form.append("file", params.file, fullFileName);

  const uploadRes = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    },
  );

  if (uploadRes.status === 401 || uploadRes.status === 403) {
    cachedDriveAccessToken = null;
    const storage = getSafeLocalStorage();
    try {
      storage.removeItem(DRIVE_AUTH_STORAGE_KEY);
    } catch {}
    throw new Error("Google Drive session expired. Please click Sync to refresh.");
  }

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => "");
    throw new Error(`Google Drive upload failed (${uploadRes.status}): ${errText}`);
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
  };

  return {
    driveFileId: uploaded.id,
    driveFolderName: folderName,
    renamedFileName: uploaded.name || fullFileName,
    baseFileName: baseName,
    ...(uploaded.webViewLink ? { webViewLink: uploaded.webViewLink } : {}),
  };
}

/**
 * Deletes a document from Google Drive (called only after explicit user confirmation).
 */
export async function deleteVaultDocumentFromGoogleDrive(
  driveFileId: string,
  accessToken: string = cachedDriveAccessToken || "",
): Promise<void> {
  if (!accessToken || !driveFileId) return;
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${driveFileId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed to remove file from Google Drive (${res.status})`);
  }
}

/**
 * Triggers a browser download of a stored vault document using its automatically renamed
 * `<username>_<doctype>.<ext>` filename.
 */
export function triggerVaultDocumentDownload(docItem: StoredVaultDocument): void {
  if (typeof document === "undefined" || !docItem.dataUrl) return;
  const link = document.createElement("a");
  link.href = docItem.dataUrl;
  link.download = docItem.renamedFileName || `${docItem.baseFileName}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

const VAULT_IDB_NAME = "xperter_vault_store";
const VAULT_IDB_STORE = "doc_blobs";
const INLINE_STORAGE_CHAR_LIMIT = 240_000;

function openVaultBlobDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(VAULT_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VAULT_IDB_STORE)) {
          db.createObjectStore(VAULT_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveVaultBlobDataUrl(docId: string, dataUrl: string): Promise<void> {
  if (!docId || !dataUrl) return;
  const db = await openVaultBlobDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_IDB_STORE, "readwrite");
      tx.objectStore(VAULT_IDB_STORE).put(dataUrl, docId);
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

export async function loadVaultBlobDataUrl(docId: string): Promise<string | null> {
  if (!docId) return null;
  const db = await openVaultBlobDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_IDB_STORE, "readonly");
      const req = tx.objectStore(VAULT_IDB_STORE).get(docId);
      req.onsuccess = () => {
        const result = typeof req.result === "string" ? req.result : null;
        db.close();
        resolve(result);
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

export async function deleteVaultBlobDataUrl(docId: string): Promise<void> {
  if (!docId) return;
  const db = await openVaultBlobDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VAULT_IDB_STORE, "readwrite");
      tx.objectStore(VAULT_IDB_STORE).delete(docId);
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

/**
 * Persists vault documents so metadata always fits in localStorage while large
 * data URLs (>240KB) are stored safely in IndexedDB without triggering quota drops.
 */
export async function persistVaultDocumentsSafely(
  userKey: string,
  docs: StoredVaultDocument[],
): Promise<void> {
  const compactDocs: StoredVaultDocument[] = [];
  for (const docItem of docs) {
    if (docItem.dataUrl && docItem.dataUrl.length > INLINE_STORAGE_CHAR_LIMIT) {
      await saveVaultBlobDataUrl(docItem.id, docItem.dataUrl);
      compactDocs.push({ ...docItem, dataUrl: "" });
    } else {
      compactDocs.push(docItem);
    }
  }

  const storage = getSafeLocalStorage();
  try {
    storage.setItem(`${VAULT_DOCS_PREFIX}${userKey}`, JSON.stringify(compactDocs));
  } catch {
    // If localStorage is still tight due to many records, offload remaining dataUrls to IndexedDB
    const metadataOnly = await Promise.all(
      docs.map(async (docItem) => {
        if (docItem.dataUrl) {
          await saveVaultBlobDataUrl(docItem.id, docItem.dataUrl);
        }
        return { ...docItem, dataUrl: "" };
      }),
    );
    try {
      storage.setItem(`${VAULT_DOCS_PREFIX}${userKey}`, JSON.stringify(metadataOnly));
    } catch {
      // Ignore unrecoverable storage errors
    }
  }
}

/**
 * Loads vault documents synchronously from localStorage and rehydrates any
 * large payloads saved in IndexedDB.
 */
export async function hydrateVaultDocumentsSafely(
  userKey: string,
  username: string,
): Promise<StoredVaultDocument[]> {
  const baseDocs = loadVaultDocuments(userKey, username);
  if (baseDocs.length === 0) return baseDocs;
  const hydrated = await Promise.all(
    baseDocs.map(async (docItem) => {
      if (docItem.dataUrl) return docItem;
      const blobDataUrl = await loadVaultBlobDataUrl(docItem.id);
      return blobDataUrl ? { ...docItem, dataUrl: blobDataUrl } : docItem;
    }),
  );
  return hydrated;
}

export interface CloudUploadedItem {
  id: string;
  name: string;
  sizeBytes: number;
  sizeFormatted: string;
  mimeType: string;
  folderName: string;
  folderPath?: string;
  category?: string;
  documentSubfolder?: string;
  relativePath?: string;
  driveFileId?: string;
  webViewLink?: string;
  uploadedAtIso: string;
  dataUrl?: string;
  syncedToDrive: boolean;
}

const CLOUD_FILES_PREFIX = "lumen.cloud.files.";
const CLOUD_FOLDER_PREFIX = "lumen.cloud.foldername.";

export function isSpecimenCloudFile(item: Partial<CloudUploadedItem> | null | undefined): boolean {
  if (!item) return true;
  if (typeof item.id === "string" && item.id.startsWith("specimen_")) return true;
  if (typeof item.driveFileId === "string" && item.driveFileId.startsWith("demo_drive_")) {
    return true;
  }
  return false;
}

export function loadCloudFiles(uid: string): CloudUploadedItem[] {
  const store = getSafeLocalStorage();
  const raw = store.getItem(`${CLOUD_FILES_PREFIX}${uid}`);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => !isSpecimenCloudFile(item));
  } catch {
    return [];
  }
}

export function saveCloudFiles(uid: string, files: CloudUploadedItem[]): void {
  const store = getSafeLocalStorage();
  try {
    const sanitized = files.filter((item) => !isSpecimenCloudFile(item));
    store.setItem(`${CLOUD_FILES_PREFIX}${uid}`, JSON.stringify(sanitized));
  } catch {
    // Ignore storage errors
  }
}

export function getCustomCloudFolderName(uid: string, fallback = XPERTER_ROOT_FOLDER_NAME): string {
  const store = getSafeLocalStorage();
  const raw = store.getItem(`${CLOUD_FOLDER_PREFIX}${uid}`);
  return raw && raw.trim() ? raw.trim() : fallback;
}

export function setCustomCloudFolderName(uid: string, folderName: string): void {
  const store = getSafeLocalStorage();
  try {
    store.setItem(`${CLOUD_FOLDER_PREFIX}${uid}`, folderName.trim());
  } catch {
    // Ignore storage errors
  }
}

/**
 * Uploads any generic file to Google Drive with unlimited size support (resumable > 5 MiB).
 * Automatically classifies and routes the file into category and document subfolders
 * under the user's chosen root folder (default "Xperter").
 */
export async function uploadGenericFileToGoogleDrive(params: {
  file: File;
  folderName?: string;
  customRootFolderName?: string;
  category?: XperterCategory;
  documentSubfolder?: DocumentSubfolder;
  relativePath?: string;
  accessToken?: string;
  userKey?: string;
  onProgress?: (percent: number) => void;
}): Promise<{
  driveFileId: string;
  fileId: string;
  folderId: string;
  folderName: string;
  folderPath: string;
  fileName: string;
  classification?: FileClassificationResult;
  webViewLink?: string;
}> {
  const token = params.accessToken || getDriveAccessToken();
  if (!token) {
    throw new Error("Connect your Google Account to upload files to Google Drive.");
  }

  const effectiveFolderName =
    (params.customRootFolderName || params.folderName || XPERTER_ROOT_FOLDER_NAME).trim() ||
    XPERTER_ROOT_FOLDER_NAME;

  const uploaded = await uploadClassifiedFileToXperter({
    file: params.file,
    userKey: params.userKey || cachedDriveUserEmail || "default",
    accessToken: token,
    rootFolderName: effectiveFolderName,
    categoryOverride: params.category,
    documentSubfolderOverride: params.documentSubfolder,
    onProgress: params.onProgress,
  });

  return {
    driveFileId: uploaded.driveFileId,
    fileId: uploaded.driveFileId,
    folderId: uploaded.folderId,
    folderName: uploaded.classification.folderName,
    folderPath: uploaded.folderPath,
    fileName: uploaded.fileName,
    classification: uploaded.classification,
    ...(uploaded.webViewLink ? { webViewLink: uploaded.webViewLink } : {}),
  };
}

/**
 * Renames a folder in Google Drive.
 */
export async function renameDriveFolder(
  folderId: string,
  newFolderName: string,
  accessToken: string = cachedDriveAccessToken || "",
): Promise<void> {
  if (!accessToken || !folderId) return;
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${folderId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name: newFolderName }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Failed to rename Google Drive folder: ${errText}`);
  }
}

/**
 * Renames the active Cloudup root folder on Google Drive (or creates it if not yet cached)
 * and updates the cached root folder name.
 */
export async function renameXperterRootFolder(params: {
  userKey: string;
  currentFolderName: string;
  newFolderName: string;
  accessToken?: string;
}): Promise<void> {
  const token = params.accessToken || getDriveAccessToken();
  const cleanNewName = params.newFolderName.trim();
  if (!token || !cleanNewName) return;

  const cached = getXperterFolderCache(params.userKey);
  let targetFolderId = cached?.rootFolderId;

  if (!targetFolderId) {
    const ensured = await ensureDriveUserDocFolder(
      "",
      token,
      params.currentFolderName || XPERTER_ROOT_FOLDER_NAME,
    );
    targetFolderId = ensured.folderId;
  }

  await renameDriveFolder(targetFolderId, cleanNewName, token);

  if (cached) {
    saveXperterFolderCache(params.userKey, {
      ...cached,
      rootFolderId: targetFolderId,
      rootFolderName: cleanNewName,
      lastUpdatedIso: new Date().toISOString(),
    });
  }
}

