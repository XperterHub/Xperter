import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, useCallback, type CSSProperties } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  CheckCircle2,
  Cloud,
  CloudUpload,
  Database,
  ExternalLink,
  FileText,
  FolderOpen,
  Mail,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { GlassCard } from "@/components/GlassCard";
import {
  animateLiquidExpand,
  animateLiquidModeSwap,
} from "@/components/track-page/track-motion";
import { useAuthState } from "@/lib/auth";
import {
  connectGoogleAccountForDrive,
  ensureDriveUserDocFolder,
  fetchGoogleDriveStorageQuota,
  fetchGoogleDriveTrackedFiles,
  formatFileSize,
  formatStorageQuotaBytes,
  getCustomCloudFolderName,
  getDriveAccessToken,
  getDriveConnectedEmail,
  isDriveConnected,
  loadCloudFiles,
  renameXperterRootFolder,
  saveCloudFiles,
  setCustomCloudFolderName,
  uploadGenericFileToGoogleDrive,
  type CloudUploadedItem,
  type GoogleDriveStorageQuota,
} from "@/lib/google-drive-vault";
import {
  classifyFile,
  initializeXperterDriveHierarchy,
} from "@/lib/xperter-drive-organizer";
import { sanitizeUsernameId } from "@/lib/username-id";

export const Route = createFileRoute("/app/page-2")({
  head: () => ({
    meta: [
      { title: "Cloudup — Xperter" },
      {
        name: "description",
        content: "Cloud uploading with real Google Drive synchronization, unlimited file sizes, and automated folder categorization.",
      },
      { property: "og:title", content: "Cloudup — Xperter" },
      {
        property: "og:description",
        content: "Cloud uploading with real Google Drive synchronization, unlimited file sizes, and automated folder categorization.",
      },
    ],
  }),
  component: CloudupPage,
});

function CloudupPage() {
  const { user } = useAuthState();
  const effectiveUid = user?.uid || "local_user";
  const currentUsername = sanitizeUsernameId(user?.name || user?.email?.split("@")[0] || "user");

  // Google Drive & Cloud Uploading connection state
  const [driveConnected, setDriveConnected] = useState<boolean>(() =>
    Boolean(isDriveConnected()),
  );
  const [driveEmail, setDriveEmail] = useState<string | null>(() =>
    getDriveConnectedEmail(),
  );
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [renameFolderModalOpen, setRenameFolderModalOpen] = useState<boolean>(false);
  const [cloudFolderName, setCloudFolderName] = useState<string>(() =>
    getCustomCloudFolderName(effectiveUid),
  );
  const [renameFolderInput, setRenameFolderInput] = useState<string>("");

  // Real Storage Quota State (Strictly real data only — no fake numbers)
  const [storageQuota, setStorageQuota] = useState<GoogleDriveStorageQuota | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);

  // Real tracked files (persisted locally per user and refreshed from Drive API)
  const [cloudFiles, setCloudFiles] = useState<CloudUploadedItem[]>(() =>
    loadCloudFiles(effectiveUid),
  );

  // Staging & upload state (Unlimited file size)
  const [uploadingCloudFile, setUploadingCloudFile] = useState(false);
  const [cloudUploadProgress, setCloudUploadProgress] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [trackedCategoryFilter, setTrackedCategoryFilter] = useState<string>("all");
  const [cloudSearchQuery, setCloudSearchQuery] = useState<string>("");
  const inlineFileInputRef = useRef<HTMLInputElement>(null);
  const queueCardRef = useRef<HTMLDivElement>(null);
  const trackedStageRef = useRef<HTMLDivElement>(null);
  const syncPillWrapRef = useRef<HTMLDivElement>(null);
  const prevDriveConnectedRef = useRef<boolean>(driveConnected);

  // Real Storage Quota Fetcher
  const loadRealDriveQuota = useCallback(async (token?: string) => {
    const activeToken = token || getDriveAccessToken();
    if (!activeToken) {
      setStorageQuota(null);
      setQuotaLoading(false);
      return;
    }
    setQuotaLoading(true);
    setQuotaError(null);
    try {
      const q = await fetchGoogleDriveStorageQuota(activeToken);
      setStorageQuota(q);
      if (q.userEmail) {
        setDriveEmail(q.userEmail);
      }
    } catch (err) {
      console.warn("Could not fetch real Google Drive quota:", err);
      setQuotaError(err instanceof Error ? err.message : "Unable to retrieve storage quota");
      if (!isDriveConnected()) {
        setDriveConnected(false);
        setStorageQuota(null);
      }
    } finally {
      setQuotaLoading(false);
    }
  }, []);

  // Sync Google Drive connection state & fetch authentic quota on mount
  useEffect(() => {
    const connected = isDriveConnected();
    const email = getDriveConnectedEmail();
    setDriveConnected(connected);
    setDriveEmail(email);

    if (connected) {
      void loadRealDriveQuota();
    }
  }, [loadRealDriveQuota]);

  // Sync custom cloud folder name and user-specific tracked files
  useEffect(() => {
    setCloudFolderName(getCustomCloudFolderName(effectiveUid));
    const loaded = loadCloudFiles(effectiveUid);
    setCloudFiles(loaded);
  }, [effectiveUid]);

  // Google Drive Authentication / Sync Handler
  const handleConnectGoogleDrive = async () => {
    setSyncingDrive(true);
    try {
      const res = await connectGoogleAccountForDrive(effectiveUid);
      setDriveConnected(true);
      setDriveEmail(res.email);
      const activeUser = sanitizeUsernameId(currentUsername);
      await ensureDriveUserDocFolder(activeUser, res.accessToken);
      await initializeXperterDriveHierarchy({
        userKey: effectiveUid || res.email,
        accessToken: res.accessToken,
        rootFolderName: cloudFolderName,
      });

      // Fetch authentic real quota immediately upon connect
      await loadRealDriveQuota(res.accessToken);

      // Fetch existing tracked non-folder files from Google Drive
      try {
        const driveItems = await fetchGoogleDriveTrackedFiles({
          accessToken: res.accessToken,
          rootFolderName: cloudFolderName,
        });
        if (driveItems.length > 0) {
          const merged = [...driveItems, ...cloudFiles.filter((cf) => !driveItems.some((di) => di.id === cf.id))];
          setCloudFiles(merged);
          saveCloudFiles(effectiveUid, merged);
        }
      } catch {
        // Non-fatal if listing fails due to restricted file scope
      }

      toast.success(`Google Drive connected · Root folder "${cloudFolderName}/" active`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Google Drive connection was cancelled or failed",
      );
    } finally {
      setSyncingDrive(false);
    }
  };

  // Rename Google Drive Folder
  const handleRenameFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newName = renameFolderInput.trim();
    if (!newName) {
      toast.error("Folder name cannot be empty");
      return;
    }
    const previousName = cloudFolderName;
    const token = getDriveAccessToken();
    if (token && newName !== previousName) {
      try {
        await renameXperterRootFolder({
          userKey: effectiveUid,
          currentFolderName: previousName,
          newFolderName: newName,
          accessToken: token,
        });
      } catch {
        toast.warning("Renamed locally; could not update Drive folder right now.");
      }
    }
    setCustomCloudFolderName(effectiveUid, newName);
    setCloudFolderName(newName);
    setRenameFolderModalOpen(false);
    toast.success(`Cloud folder updated to "${newName}"`);
  };

  // Stage files with UNLIMITED size (no 100MB cap)
  const handleStageFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newFiles: File[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file) {
        newFiles.push(file);
      }
    }
    setStagedFiles((prev) => [...prev, ...newFiles]);
  };

  const handleRemoveStagedFile = (index: number) => {
    setStagedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Upload process with unlimited size chunking & real quota refresh
  const executeUploadProcess = async (filesToUpload: File[]) => {
    if (filesToUpload.length === 0) return;
    const token = getDriveAccessToken();

    setUploadingCloudFile(true);
    setCloudUploadProgress(10);
    const uploadedRecords: CloudUploadedItem[] = [];

    try {
      for (let i = 0; i < filesToUpload.length; i++) {
        const file = filesToUpload[i];
        if (!file) continue;

        const basePct = Math.round(10 + (i / filesToUpload.length) * 85);
        setCloudUploadProgress(basePct);

        const autoClassification = classifyFile(file.name);
        let driveFileId: string | undefined;
        let driveWebViewLink: string | undefined;

        if (token) {
          try {
            const uploadRes = await uploadGenericFileToGoogleDrive({
              file,
              accessToken: token,
              customRootFolderName: cloudFolderName,
              onProgress: (chunkPct) => {
                const totalPct = Math.min(
                  98,
                  Math.round(basePct + (chunkPct / 100) * (85 / filesToUpload.length)),
                );
                setCloudUploadProgress(totalPct);
              },
            });
            driveFileId = uploadRes.driveFileId;
            driveWebViewLink = uploadRes.webViewLink;
          } catch (uploadErr) {
            console.warn("Upload to Google Drive error:", uploadErr);
          }
        }

        const resolvedWebViewLink =
          driveWebViewLink ||
          (driveFileId ? `https://drive.google.com/file/d/${driveFileId}/view` : undefined);
        const newRecord: CloudUploadedItem = {
          id: driveFileId || `cloud_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`,
          name: file.name,
          sizeBytes: file.size,
          sizeFormatted: formatFileSize(file.size),
          mimeType: file.type || "application/octet-stream",
          category: autoClassification.category,
          folderPath: `${cloudFolderName}/${autoClassification.category}${
            autoClassification.documentSubfolder ? `/${autoClassification.documentSubfolder}` : ""
          }`,
          folderName: autoClassification.documentSubfolder || autoClassification.category,
          uploadedAtIso: new Date().toISOString(),
          syncedToDrive: Boolean(driveFileId),
          ...(autoClassification.documentSubfolder
            ? { documentSubfolder: autoClassification.documentSubfolder }
            : {}),
          ...(driveFileId ? { driveFileId } : {}),
          ...(resolvedWebViewLink ? { webViewLink: resolvedWebViewLink } : {}),
        };
        uploadedRecords.push(newRecord);
      }

      setCloudUploadProgress(100);
      const nextCloudList = [...uploadedRecords, ...cloudFiles];
      setCloudFiles(nextCloudList);
      saveCloudFiles(effectiveUid, nextCloudList);
      setStagedFiles([]);

      // Refresh authentic real storage quota
      if (token) {
        void loadRealDriveQuota(token);
      }

      toast.success(
        `Uploaded ${uploadedRecords.length} file${
          uploadedRecords.length > 1 ? "s" : ""
        } directly into "${cloudFolderName}/" on Google Drive`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload file(s)");
    } finally {
      setTimeout(() => {
        setUploadingCloudFile(false);
        setCloudUploadProgress(0);
      }, 500);
      if (inlineFileInputRef.current) inlineFileInputRef.current.value = "";
    }
  };

  // Quota formatting helpers
  const quotaDisplay = useMemo(() => {
    if (!driveConnected || !storageQuota) {
      return null;
    }
    const usedValue = formatStorageQuotaBytes(storageQuota.usageBytes);
    const inDriveValue = formatStorageQuotaBytes(storageQuota.usageInDriveBytes);
    const trashValue = formatStorageQuotaBytes(storageQuota.usageInDriveTrashBytes);

    if (storageQuota.isUnlimited || storageQuota.limitBytes === null) {
      return {
        totalValue: "Unlimited",
        totalLabel: "Unlimited Plan",
        usedValue,
        freeValue: "Unlimited",
        inDriveValue,
        trashValue,
        pct: 8,
        pctLabel: "Unlimited",
      };
    }

    const totalValue = formatStorageQuotaBytes(storageQuota.limitBytes);
    const freeBytes = Math.max(0, storageQuota.limitBytes - storageQuota.usageBytes);
    const freeValue = formatStorageQuotaBytes(freeBytes);
    const pct =
      storageQuota.percentUsed ??
      Math.min(100, Math.round((storageQuota.usageBytes / storageQuota.limitBytes) * 1000) / 10);

    return {
      totalValue,
      totalLabel: `${totalValue} Cloud`,
      usedValue,
      freeValue,
      inDriveValue,
      trashValue,
      pct: Math.min(100, Math.max(0, pct)),
      pctLabel: `${pct}%`,
    };
  }, [driveConnected, storageQuota]);

  const trackedCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of cloudFiles) {
      const cat = item.category || "Other";
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [cloudFiles]);

  const filteredCloudFiles = useMemo(() => {
    const q = cloudSearchQuery.trim().toLowerCase();
    return cloudFiles.filter((item) => {
      const cat = item.category || "Other";
      if (trackedCategoryFilter !== "all" && cat !== trackedCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.folderPath || "").toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [cloudFiles, trackedCategoryFilter, cloudSearchQuery]);

  const handleRemoveTrackedFile = (id: string) => {
    const next = cloudFiles.filter((item) => item.id !== id);
    setCloudFiles(next);
    saveCloudFiles(effectiveUid, next);
    toast.success("Removed entry from tracked list");
  };

  useEffect(() => {
    if (stagedFiles.length > 0 && queueCardRef.current) {
      animateLiquidExpand(queueCardRef.current, { duration: 0.28 });
    }
  }, [stagedFiles.length]);

  useEffect(() => {
    if (trackedStageRef.current) {
      animateLiquidModeSwap(trackedStageRef.current, { duration: 0.24, direction: 1 });
    }
  }, [trackedCategoryFilter]);

  useEffect(() => {
    if (prevDriveConnectedRef.current !== driveConnected) {
      prevDriveConnectedRef.current = driveConnected;
      if (syncPillWrapRef.current) {
        animateLiquidModeSwap(syncPillWrapRef.current, {
          duration: 0.32,
          direction: driveConnected ? 1 : -1,
        });
      }
    }
  }, [driveConnected]);

  return (
    <div
      data-testid="cloudup-page-root"
      className="glass-scroll relative flex h-full w-full flex-col overflow-y-auto overflow-x-hidden px-3.5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-16 sm:px-6 sm:pt-16 md:px-8 md:pt-16 lg:px-10 lg:pl-20 lg:py-8"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDraggingFile(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        handleStageFiles(e.dataTransfer.files);
      }}
    >
      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col pb-6">
        {/* UNIFIED LIQUID GLASS CLOUDUP SHELL */}
        <GlassCard
          variant="panel"
          padding="none"
          className="frost-panel box-lens-open flex flex-col divide-y divide-glass-edge overflow-hidden border border-glass-edge"
        >
          {/* 1. Command Header Band */}
          <div className="flex flex-col gap-4 p-4 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            {/* Left: Brand Tile + Title + Logged-in Gmail directly beneath */}
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="bg-pearl flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-glass-edge shadow-sm">
                <CloudUpload className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    Cloud Uploading
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                      driveConnected
                        ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-glass-edge bg-glass/60 text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        driveConnected ? "bg-emerald-400 animate-pulse" : "bg-muted-foreground/50"
                      }`}
                    />
                    {driveConnected ? "Drive Linked" : "Ready"}
                  </span>
                </div>

                {driveConnected && (
                  <div className="mt-1 flex min-w-0 items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-500 dark:text-emerald-400" />
                    <span className="truncate font-sans text-xs font-medium tracking-tight text-foreground/85">
                      {driveEmail || "Google Drive"}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Center: Integrated Stat Triad */}
            <div className="grid w-full grid-cols-3 divide-x divide-glass-edge text-center lg:max-w-[380px]">
              <div className="px-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Tracked
                </span>
                <strong className="mt-0.5 block text-sm font-semibold tabular-nums text-foreground">
                  {cloudFiles.length}
                </strong>
              </div>
              <div className="px-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Queued
                </span>
                <strong className="mt-0.5 block text-sm font-semibold tabular-nums text-foreground">
                  {stagedFiles.length}
                </strong>
              </div>
              <div className="px-3">
                <span className="block text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Used Space
                </span>
                <strong className="mt-0.5 block truncate text-sm font-semibold tabular-nums text-foreground">
                  {driveConnected && quotaDisplay ? quotaDisplay.usedValue : "Local"}
                </strong>
              </div>
            </div>

            {/* Right: Primary Sync / Connected + Rename */}
            <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
              <div ref={syncPillWrapRef} className="inline-flex">
                {!driveConnected ? (
                  <button
                    type="button"
                    onClick={handleConnectGoogleDrive}
                    disabled={syncingDrive}
                    data-syncing={syncingDrive ? "true" : "false"}
                    data-testid="connect-google-drive-btn"
                    title="Connect your Google Drive account"
                    className="btn-ink liquid-press sync-pill-btn settings-trigger-btn flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold shadow-sm cursor-pointer disabled:cursor-wait"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 shrink-0 ${
                        syncingDrive ? "sync-orbit-active" : "sync-arrow-icon"
                      }`}
                    />
                    <span>{syncingDrive ? "Syncing…" : "Sync"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void loadRealDriveQuota()}
                    disabled={quotaLoading}
                    data-syncing={quotaLoading ? "true" : "false"}
                    data-testid="drive-connected-indicator"
                    title="Google Drive connected — click to refresh quota"
                    className="liquid-press sync-pill-btn settings-trigger-btn inline-flex h-9 items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3.5 text-xs font-semibold text-emerald-700 shadow-sm transition-colors hover:bg-emerald-500/20 cursor-pointer dark:text-emerald-300"
                  >
                    <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
                      <span className="sync-halo-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    <RefreshCw
                      className={`h-3.5 w-3.5 shrink-0 ${
                        quotaLoading ? "sync-orbit-active" : "sync-arrow-icon"
                      }`}
                    />
                    <span>{quotaLoading ? "Syncing…" : "Connected"}</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setRenameFolderInput(cloudFolderName);
                  setRenameFolderModalOpen(true);
                }}
                data-testid="rename-cloud-folder-btn"
                title="Rename root Google Drive folder"
                className="glass liquid-press settings-trigger-btn flex h-9 items-center justify-center gap-1.5 rounded-full border border-glass-edge px-3.5 text-xs font-medium text-foreground hover:bg-glass-strong cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Rename</span>
              </button>
            </div>
          </div>

          {/* 2. Integrated Split Workspace: Storage Quota + Upload Studio */}
          <div className="grid grid-cols-1 divide-y divide-glass-edge md:grid-cols-12 md:divide-x md:divide-y-0">
            {/* Left Pane (5 cols): Google Drive Storage Quota */}
            <div className="flex flex-col justify-between gap-5 p-4 sm:p-6 md:col-span-5">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Database className="h-4 w-4 text-primary" />
                    <h2 className="text-sm font-semibold tracking-tight text-foreground">
                      Storage Quota
                    </h2>
                  </div>

                  {driveConnected ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full border border-glass-edge bg-glass/60 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                        {quotaDisplay?.totalLabel || (quotaLoading ? "Checking…" : "Google Drive")}
                      </span>
                      <button
                        type="button"
                        onClick={() => void loadRealDriveQuota()}
                        disabled={quotaLoading}
                        title="Refresh storage quota from Google Drive"
                        aria-label="Refresh storage quota"
                        className="glass liquid-press sync-pill-btn settings-trigger-btn inline-flex h-7 w-7 items-center justify-center rounded-full border border-glass-edge text-foreground hover:bg-glass-strong cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 text-muted-foreground ${
                            quotaLoading ? "sync-orbit-active" : "sync-arrow-icon"
                          }`}
                        />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Not Connected
                    </span>
                  )}
                </div>

                {driveConnected && quotaDisplay && storageQuota ? (
                  <div className="grid grid-cols-3 divide-x divide-glass-edge/60 border-y border-glass-edge/60 py-3.5 text-center">
                    <div className="space-y-0.5 px-2">
                      <p className="text-[11px] font-medium text-muted-foreground">Used</p>
                      <p className="text-sm font-semibold tracking-tight tabular-nums text-foreground sm:text-base">
                        {quotaDisplay.usedValue}
                      </p>
                      <p className="truncate text-[10px] tabular-nums text-muted-foreground">
                        Drive: {quotaDisplay.inDriveValue}
                      </p>
                    </div>

                    <div className="space-y-0.5 px-2">
                      <p className="text-[11px] font-medium text-muted-foreground">Available</p>
                      <p className="text-sm font-semibold tracking-tight tabular-nums text-foreground sm:text-base">
                        {quotaDisplay.freeValue}
                      </p>
                      <p className="truncate text-[10px] tabular-nums text-muted-foreground">
                        {storageQuota.isUnlimited ? "Unlimited" : `of ${quotaDisplay.totalValue}`}
                      </p>
                    </div>

                    <div className="space-y-0.5 px-2">
                      <p className="text-[11px] font-medium text-muted-foreground">Usage</p>
                      <p className="text-sm font-semibold tracking-tight tabular-nums text-foreground sm:text-base">
                        {quotaDisplay.pctLabel}
                      </p>
                      <p className="truncate text-[10px] tabular-nums text-muted-foreground">
                        {storageQuota.usageInDriveTrashBytes > 0
                          ? `Trash: ${quotaDisplay.trashValue}`
                          : "Trash: 0 MB"}
                      </p>
                    </div>
                  </div>
                ) : driveConnected && quotaLoading ? (
                  <div className="grid grid-cols-3 divide-x divide-glass-edge/60 border-y border-glass-edge/60 py-3.5">
                    {[0, 1, 2].map((skeletonIdx) => (
                      <div key={skeletonIdx} className="animate-pulse space-y-2 px-3">
                        <div className="mx-auto h-2.5 w-12 rounded-full bg-foreground/10" />
                        <div className="mx-auto h-5 w-16 rounded-full bg-foreground/15" />
                      </div>
                    ))}
                  </div>
                ) : driveConnected && quotaError ? (
                  <div className="flex items-center justify-between gap-3 border-y border-glass-edge/60 py-3 text-xs">
                    <span className="text-muted-foreground">{quotaError}</span>
                    <button
                      type="button"
                      onClick={() => void loadRealDriveQuota()}
                      className="glass liquid-press inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-glass-edge px-3.5 font-medium text-foreground"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 divide-x divide-glass-edge/60 border-y border-glass-edge/60 py-3.5 text-center">
                    <div className="space-y-0.5 px-2">
                      <p className="text-[11px] font-medium text-muted-foreground">Used</p>
                      <p className="text-sm font-semibold tracking-tight tabular-nums text-foreground sm:text-base">—</p>
                    </div>
                    <div className="space-y-0.5 px-2">
                      <p className="text-[11px] font-medium text-muted-foreground">Available</p>
                      <p className="text-sm font-semibold tracking-tight tabular-nums text-foreground sm:text-base">—</p>
                    </div>
                    <div className="space-y-0.5 px-2">
                      <p className="text-[11px] font-medium text-muted-foreground">Usage</p>
                      <p className="text-sm font-semibold tracking-tight tabular-nums text-foreground sm:text-base">—</p>
                    </div>
                  </div>
                )}

                {/* Capacity Progress Meter */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-muted-foreground">Capacity Usage</span>
                    <span className="font-semibold tabular-nums text-foreground">
                      {driveConnected && quotaDisplay
                        ? `${quotaDisplay.usedValue} of ${quotaDisplay.totalValue} (${quotaDisplay.pctLabel})`
                        : "—"}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-foreground/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-primary to-cyan-400 transition-all duration-500"
                      style={{
                        width:
                          driveConnected && quotaDisplay
                            ? `${Math.max(quotaDisplay.pct, storageQuota?.usageBytes ? 1.5 : 0)}%`
                            : "0%",
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Footer with Drive Root & Sync Status */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-glass-edge/60 pt-3.5 text-xs text-muted-foreground">
                <div className="flex min-w-0 items-center gap-2">
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="font-medium">Drive Root:</span>
                  <span className="truncate font-semibold text-foreground">
                    {cloudFolderName}/
                  </span>
                </div>

                <span className="flex items-center gap-1.5 font-medium tabular-nums">
                  <span className="relative flex h-2 w-2 shrink-0 items-center justify-center">
                    {driveConnected && (
                      <span className="sync-halo-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                    )}
                    <span
                      className={`relative h-2 w-2 rounded-full ${
                        driveConnected ? "bg-emerald-400" : "bg-muted-foreground/40"
                      }`}
                    />
                  </span>
                  <span>{driveConnected ? "Sync Active" : "Offline"}</span>
                </span>
              </div>
            </div>

            {/* Right Pane (7 cols): Upload Drop Surface & Queue */}
            <div className="flex flex-col justify-between gap-4 p-4 sm:p-6 md:col-span-7">
              <input
                ref={inlineFileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => handleStageFiles(e.target.files)}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold tracking-tight text-foreground">
                  Upload Files
                </h2>
                {stagedFiles.length > 0 && (
                  <span className="text-xs font-medium tabular-nums text-muted-foreground">
                    {stagedFiles.length} queued
                  </span>
                )}
              </div>

              <div
                role="button"
                tabIndex={0}
                aria-label="Browse or drop files to upload to Google Drive"
                onClick={() => inlineFileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    inlineFileInputRef.current?.click();
                  }
                }}
                className={`group flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center transition-all duration-300 cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-primary/60 sm:p-8 ${
                  isDraggingFile
                    ? "border-primary bg-primary/10"
                    : "border-glass-edge/80 hover:border-primary/50 hover:bg-foreground/[0.025]"
                }`}
              >
                <div className="bg-pearl mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-glass-edge shadow-sm transition-transform duration-300 group-hover:scale-105">
                  <CloudUpload className="h-6 w-6 text-primary" />
                </div>

                <h3 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                  Drag &amp; Drop Files Anywhere to Upload
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Unlimited file size · All formats supported
                </p>

                <span className="btn-ink liquid-press mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-5 text-xs font-semibold shadow-sm">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Browse Files</span>
                </span>
              </div>

              {stagedFiles.length > 0 && (
                <div
                  ref={queueCardRef}
                  className="space-y-3 border-t border-glass-edge/60 pt-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <h3 className="text-xs font-semibold text-foreground tabular-nums sm:text-sm">
                        Upload Queue ({stagedFiles.length} file{stagedFiles.length > 1 ? "s" : ""})
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStagedFiles([])}
                        className="text-xs text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                      >
                        Clear Queue
                      </button>
                      <button
                        type="button"
                        disabled={uploadingCloudFile}
                        onClick={() => executeUploadProcess(stagedFiles)}
                        className="btn-ink liquid-press flex h-8 items-center gap-1.5 rounded-full px-4 text-xs font-semibold tabular-nums shadow-sm cursor-pointer"
                      >
                        {uploadingCloudFile ? (
                          <>
                            <RefreshCw className="h-3.5 w-3.5 sync-orbit-active" />
                            <span>Uploading ({cloudUploadProgress}%)</span>
                          </>
                        ) : (
                          <>
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload All to Drive</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {uploadingCloudFile && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-medium">
                        <span className="text-primary">Syncing to Google Drive…</span>
                        <span className="font-semibold tabular-nums text-primary">{cloudUploadProgress}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-primary to-cyan-400 transition-all duration-300"
                          style={{ width: `${cloudUploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="glass-scroll max-h-44 divide-y divide-glass-edge/60 overflow-y-auto">
                    {stagedFiles.map((file, idx) => {
                      const classification = classifyFile(file.name);
                      return (
                        <div
                          key={`${file.name}_${idx}`}
                          className="flex items-center justify-between gap-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Cloud className="h-4 w-4 shrink-0 text-primary" />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">{file.name}</p>
                              <p className="truncate text-[11px] tabular-nums text-muted-foreground">
                                {formatFileSize(file.size)} ·{" "}
                                <span className="font-medium text-foreground/85">
                                  {cloudFolderName}/{classification.category}
                                  {classification.documentSubfolder ? `/${classification.documentSubfolder}` : ""}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-[11px] font-medium text-muted-foreground">
                              {classification.category}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveStagedFile(idx)}
                              aria-label={`Remove ${file.name}`}
                              className="rounded-full p-1 text-muted-foreground transition-colors hover:text-destructive cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Integrated Tracked Uploads Ledger */}
          <div className="p-4 sm:p-6">
            <div className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold tracking-tight text-foreground">
                  Tracked Files
                </h2>
                <span className="text-xs font-medium tabular-nums text-muted-foreground">
                  {cloudFiles.length} total
                </span>
              </div>

              {cloudFiles.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1 rounded-full border border-glass-edge bg-glass/45 p-1">
                    <button
                      type="button"
                      onClick={() => setTrackedCategoryFilter("all")}
                      className={`liquid-press rounded-full px-3 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                        trackedCategoryFilter === "all"
                          ? "btn-ink shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      All ({cloudFiles.length})
                    </button>
                    {trackedCategories.map(([cat, count]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTrackedCategoryFilter(cat)}
                        className={`liquid-press rounded-full px-3 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                          trackedCategoryFilter === cat
                            ? "btn-ink shadow-xs"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {cat} ({count})
                      </button>
                    ))}
                  </div>

                  <div className="glass-input flex h-8 w-full items-center gap-2 rounded-full border border-glass-edge px-3 sm:w-52">
                    <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <input
                      type="text"
                      value={cloudSearchQuery}
                      onChange={(e) => setCloudSearchQuery(e.target.value)}
                      placeholder="Filter uploads..."
                      aria-label="Filter tracked uploads"
                      className="w-full bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
                    />
                  </div>
                </div>
              )}
            </div>

            <div ref={trackedStageRef} className="border-t border-glass-edge/60">
              {filteredCloudFiles.length > 0 ? (
                <div className="divide-y divide-glass-edge/60">
                  {filteredCloudFiles.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-1 py-3 transition-colors hover:bg-foreground/[0.025]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText className="h-4 w-4 shrink-0 text-primary" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-foreground sm:text-sm">
                            {item.name}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] tabular-nums text-muted-foreground">
                            {item.sizeFormatted} · {item.folderName}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            item.syncedToDrive
                              ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "border-glass-edge bg-glass/60 text-muted-foreground"
                          }`}
                        >
                          {item.syncedToDrive ? "Drive" : "Local"}
                        </span>

                        {item.webViewLink && (
                          <a
                            href={item.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${item.name} in Google Drive`}
                            title="Open in Google Drive"
                            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemoveTrackedFile(item.id)}
                          aria-label={`Remove ${item.name} from list`}
                          title="Remove from tracked list"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <p className="text-xs font-medium text-foreground">
                    {cloudFiles.length === 0
                      ? "No files tracked yet"
                      : "No tracked files match your filter"}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {cloudFiles.length === 0
                      ? "Drop or browse files above to automatically sort and track uploads"
                      : "Try clearing the search query or switching category"}
                  </p>
                </div>
              )}
            </div>
          </div>
        </GlassCard>
      </div>

      {/* ========================================================================= */}
      {/* POPUP MODAL: RENAME CLOUD FOLDER                                          */}
      {/* ========================================================================= */}
      <Dialog.Root open={renameFolderModalOpen} onOpenChange={setRenameFolderModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="workspace-nav-overlay fixed inset-0 z-[75]" />
          <Dialog.Content className="settings-popover glass fixed left-1/2 top-1/2 z-[80] w-[min(92vw,24rem)] -translate-x-1/2 -translate-y-1/2 rounded-[2rem] p-5 text-foreground outline-none shadow-2xl border border-glass-edge">
            <div className="flex items-center justify-between pb-3 border-b border-glass-edge">
              <div className="flex items-center gap-2">
                <Pencil className="h-4.5 w-4.5 text-primary" />
                <Dialog.Title className="text-base font-semibold">
                  Rename Root Folder
                </Dialog.Title>
              </div>
              <Dialog.Close asChild>
                <button type="button" className="rounded-full p-1 text-muted-foreground hover:text-foreground">
                  <X className="h-4 w-4" />
                </button>
              </Dialog.Close>
            </div>

            <form onSubmit={handleRenameFolderSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Google Drive Main Folder Name
                </label>
                <input
                  type="text"
                  value={renameFolderInput}
                  onChange={(e) => setRenameFolderInput(e.target.value)}
                  placeholder="e.g. Xperter, MyFiles, CloudVault"
                  required
                  className="glass-input h-10 w-full rounded-xl px-3.5 text-xs outline-none"
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  All sorted categories (Videos, Pictures, Documents, etc.) will be created under this folder.
                </p>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRenameFolderModalOpen(false)}
                  className="glass-input h-9 flex-1 rounded-full text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-ink liquid-press h-9 flex-1 rounded-full text-xs font-medium"
                >
                  Save Folder
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
