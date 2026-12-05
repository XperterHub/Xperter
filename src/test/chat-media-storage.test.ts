import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const driveState = {
  connected: false,
  token: "",
  uploadCalls: [] as Array<{
    name: string;
    category?: string;
    customRoot?: string;
  }>,
};

vi.mock("@/lib/google-drive-vault", () => ({
  formatFileSize: (bytes: number) => `${bytes} B`,
  getCustomCloudFolderName: (uid: string) => `Xperter_${uid}`,
  getDriveAccessToken: () => driveState.token,
  isDriveConnected: () => driveState.connected,
  uploadGenericFileToGoogleDrive: vi.fn(async (params: any) => {
    driveState.uploadCalls.push({
      name: params.file?.name || "unknown",
      category: params.category,
      customRoot: params.customRootFolderName,
    });
    params.onProgress?.(100);
    return {
      driveFileId: "drv_test_media_001",
      webViewLink: "https://drive.google.com/file/d/drv_test_media_001/view",
      folderPath: `${params.customRootFolderName || "Xperter"}/${params.category || "Documents"}`,
    };
  }),
}));

import {
  buildChatMediaUri,
  detectChatMediaKind,
  detectIsAppBuildRuntime,
  getActiveMediaStorageMode,
  parseChatMediaUri,
  resolveChatMediaPlayback,
  storeChatMediaAsset,
} from "@/lib/chat-media-storage";

describe("Hybrid Chat Media Storage (Google Drive Web vs Local Device App)", () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalMatchMedia = window.matchMedia;

  beforeEach(() => {
    driveState.connected = false;
    driveState.token = "";
    driveState.uploadCalls = [];
    delete (window as any).electronAPI;
    delete (window as any).Capacitor;
    delete (window as any).__TAURI__;
    delete (window as any).ReactNativeWebView;

    Object.defineProperty(URL, "createObjectURL", {
      writable: true,
      configurable: true,
      value: vi.fn((blob: Blob) => `blob:test-media/${blob.type}/${blob.size}`),
    });

    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn(() => ({ matches: false })),
    });
  });

  afterEach(() => {
    delete (window as any).electronAPI;
    delete (window as any).Capacitor;
    Object.defineProperty(URL, "createObjectURL", {
      writable: true,
      configurable: true,
      value: originalCreateObjectURL,
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    vi.restoreAllMocks();
  });

  it("uploads videos, images, audio & voice notes to the user Google Drive when running on web with Drive linked", async () => {
    driveState.connected = true;
    driveState.token = "oauth_google_drive_token";

    expect(detectIsAppBuildRuntime()).toBe(false);
    expect(getActiveMediaStorageMode()).toEqual({
      isAppBuild: false,
      driveLinked: true,
      target: "google_drive",
    });

    const videoFile = new File(["mock-video-bytes"], "demo-clip.mp4", { type: "video/mp4" });
    const progressUpdates: number[] = [];
    const storedVideo = await storeChatMediaAsset({
      fileOrBlob: videoFile,
      fileName: videoFile.name,
      mimeType: videoFile.type,
      uid: "usr_web_01",
      onProgress: (pct) => progressUpdates.push(pct),
    });

    expect(storedVideo.storageTarget).toBe("google_drive");
    expect(storedVideo.kind).toBe("video");
    expect(storedVideo.isImage).toBe(false);
    expect(storedVideo.url).toContain("https://drive.google.com/file/d/drv_test_media_001/view");
    expect(storedVideo.url.length).toBeLessThan(300);
    expect(driveState.uploadCalls).toEqual([
      {
        name: "demo-clip.mp4",
        category: "Videos",
        customRoot: "Xperter_usr_web_01",
      },
    ]);
    expect(progressUpdates).toContain(100);

    const parsed = parseChatMediaUri(storedVideo.url);
    expect(parsed.driveFileId).toBe("drv_test_media_001");
    expect(parsed.kind).toBe("video");

    const resolved = await resolveChatMediaPlayback(storedVideo.url);
    expect(resolved.src).toContain("blob:test-media/video/mp4");
    expect(resolved.storageTarget).toBe("google_drive");
  });

  it("stores all assets strictly on local device when built/running as a packaged app even if Drive is linked", async () => {
    driveState.connected = true;
    driveState.token = "oauth_google_drive_token";
    (window as any).electronAPI = { platform: "win32" };

    expect(detectIsAppBuildRuntime()).toBe(true);
    expect(getActiveMediaStorageMode()).toEqual({
      isAppBuild: true,
      driveLinked: true,
      target: "local_device",
    });

    const voiceBlob = new Blob(["voice-bytes"], { type: "audio/webm" });
    const storedVoice = await storeChatMediaAsset({
      fileOrBlob: voiceBlob,
      fileName: "voice_note.webm",
      mimeType: "audio/webm",
      uid: "usr_app_01",
      isVoiceNote: true,
    });

    expect(storedVoice.storageTarget).toBe("local_device");
    expect(storedVoice.kind).toBe("voice");
    expect(storedVoice.url.startsWith("xperter-local://")).toBe(true);
    expect(driveState.uploadCalls).toHaveLength(0);

    const resolved = await resolveChatMediaPlayback(storedVoice.url);
    expect(resolved.src).toContain("blob:test-media/audio/webm");
    expect(resolved.storageTarget).toBe("local_device");
  });

  it("classifies images, videos, audio tracks, and documents cleanly", () => {
    expect(detectChatMediaKind("photo.jpg", "image/jpeg")).toBe("image");
    expect(detectChatMediaKind("clip.mov", "video/quicktime")).toBe("video");
    expect(detectChatMediaKind("track.mp3", "audio/mpeg")).toBe("audio");
    expect(detectChatMediaKind("rec.webm", "audio/webm", true)).toBe("voice");
    expect(detectChatMediaKind("contract.pdf", "application/pdf")).toBe("document");

    const localUri = buildChatMediaUri({
      mediaId: "xm_123",
      mimeType: "image/png",
      kind: "image",
    });
    expect(parseChatMediaUri(localUri)).toMatchObject({
      isInline: false,
      mediaId: "xm_123",
      mimeType: "image/png",
      kind: "image",
    });
  });
});
