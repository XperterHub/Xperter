import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { msgTestState, stableMockAuthState, stablePresenceApi } = vi.hoisted(() => {
  const user = {
    uid: "usr_msg_tester_01",
    lumenId: "LMN-TEST01",
    name: "Eshwaran N",
    email: "eshwaran@gmail.com",
    photoURL: "",
    isCloudUser: false,
  };
  return {
    msgTestState: {
      driveConnected: true,
      isAppBuild: false,
      startCallError: false,
    },
    stableMockAuthState: {
      user,
      authReady: true,
      loading: false,
    },
    stablePresenceApi: {
      resolveContactOnline: () => true,
    },
  };
});

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
  Link: ({ children, to, ...rest }: any) => (
    <a href={typeof to === "string" ? to : "/"} {...rest}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(() => ({})),
  deleteDoc: vi.fn(async () => {}),
  doc: vi.fn((_db: unknown, _col: string, id?: string) => ({ id: id || "doc_1" })),
  getDoc: vi.fn(async () => ({ exists: () => false, data: () => ({}) })),
  onSnapshot: vi.fn(() => () => {}),
  query: vi.fn(() => ({})),
  serverTimestamp: vi.fn(() => Date.now()),
  setDoc: vi.fn(async () => {}),
  updateDoc: vi.fn(async () => {}),
  where: vi.fn(() => ({})),
}));

vi.mock("@/lib/firebase", () => ({
  BLUEPRINT_LIMITS: {
    MAX_TEXT_LENGTH: 2000,
    MAX_NAME_LENGTH: 80,
    MAX_HANDLE_LENGTH: 40,
    MAX_ROLE_LENGTH: 60,
    MAX_TIME_LENGTH: 16,
    MAX_ATTACHMENT_NAME_LENGTH: 200,
    MAX_ATTACHMENT_SIZE_LENGTH: 40,
    MAX_POLL_QUESTION_LENGTH: 180,
    MAX_POLL_OPTION_LENGTH: 80,
    MAX_POLL_OPTIONS: 4,
  },
  db: {},
  handleFirestoreError: vi.fn(),
  normalizeLumenId: (id: string) => id.trim().toUpperCase(),
  OperationType: { CREATE: "create", UPDATE: "update", DELETE: "delete", LIST: "list" },
  sanitizeId: (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "_"),
}));

vi.mock("@/lib/auth", () => ({
  useAuthState: () => stableMockAuthState,
  listAllDictionaryAccounts: () => [],
  signInWithGoogle: vi.fn(async () => {}),
}));

vi.mock("@/lib/presence", () => ({
  useRealtimePresence: () => stablePresenceApi,
}));

vi.mock("@/lib/notifications", () => ({
  buildAnnouncementItem: vi.fn((x: any) => x),
  saveCustomAnnouncement: vi.fn(),
}));

vi.mock("@/components/SettingsControl", () => ({
  playSettingsLiquidSound: vi.fn(),
  triggerSettingsHaptic: vi.fn(),
}));

vi.mock("@/components/track-page/track-motion", () => ({
  animateLiquidPill: vi.fn(),
}));

vi.mock("@/lib/conversations", () => ({
  createConversationBetweenUsers: vi.fn(async (_me: any, peer: any) => ({
    id: `conv_${peer.uid || "notes"}`,
    role: "Saved Notes",
    lastMessageTime: "Now",
    participantIds: ["usr_msg_tester_01"],
    participantLumenIds: ["LMN-TEST01"],
  })),
  searchUsersInFirestore: vi.fn(async () => []),
}));

vi.mock("@/lib/realtime-sync", () => ({
  broadcastRealtimeEvent: vi.fn(),
  connectConversationCloudRelay: vi.fn(() => () => {}),
  connectUserCloudRelay: vi.fn(() => () => {}),
  getSharedConversationsForUser: vi.fn(() => []),
  getSharedFriendRequestsForUser: vi.fn(() => []),
  getSharedFriendRequestsSentByUser: vi.fn(() => []),
  readSharedMessages: vi.fn(() => []),
  saveSharedConversation: vi.fn(),
  saveSharedFriendRequest: vi.fn(),
  saveSharedMessage: vi.fn(),
  subscribeToRealtimeEvents: vi.fn(() => () => {}),
  updateSharedFriendRequestStatus: vi.fn(),
}));

vi.mock("@/lib/google-drive-vault", () => ({
  connectGoogleAccountForDrive: vi.fn(async () => {
    msgTestState.driveConnected = true;
  }),
  formatFileSize: (n: number) => `${n} B`,
  getCustomCloudFolderName: (uid: string) => `Xperter_${uid}`,
  getDriveAccessToken: () => (msgTestState.driveConnected ? "drv_tok_01" : ""),
  isDriveConnected: () => msgTestState.driveConnected,
  uploadGenericFileToGoogleDrive: vi.fn(async (params: any) => {
    params.onProgress?.(100);
    return {
      driveFileId: "drv_ui_asset_99",
      webViewLink: "https://drive.google.com/file/d/drv_ui_asset_99/view",
      folderPath: "Xperter/Videos",
    };
  }),
}));

vi.mock("@/lib/webrtc-calling", () => ({
  startWebRTCCall: vi.fn(async () => {
    if (msgTestState.startCallError) {
      throw new Error("Camera hardware not attached");
    }
    return {
      localStream: null,
      toggleMic: () => true,
      toggleCam: () => true,
      endCall: vi.fn(),
    };
  }),
  answerWebRTCCall: vi.fn(async () => ({
    localStream: null,
    toggleMic: () => true,
    toggleCam: () => true,
    endCall: vi.fn(),
  })),
  declineWebRTCCall: vi.fn(async () => {}),
  listenForIncomingCalls: vi.fn(() => () => {}),
  ringtone: { play: vi.fn(), stop: vi.fn() },
}));

import { Route } from "@/routes/app.messages";

const MessagesPage = (Route as unknown as { component: React.ComponentType }).component;

describe("Messages Page (/app/messages) WhatsApp UI & Media Workflows", () => {
  beforeEach(() => {
    window.localStorage.clear();
    msgTestState.driveConnected = true;
    msgTestState.isAppBuild = false;
    msgTestState.startCallError = false;
    delete (window as any).electronAPI;

    Object.defineProperty(URL, "createObjectURL", {
      writable: true,
      configurable: true,
      value: vi.fn((blob: Blob) => `blob:msg-ui/${blob.type}/${blob.size}`),
    });
  });

  it("supports Saved Notes, sending messages, 1-click reply quoting, emoji reactions, thread search, Drive/App media storage & calling with zero native <select>", async () => {
    render(<MessagesPage />);

    // 1. Storage badge reflects Google Drive sync in web browser
    expect(screen.getByTestId("messages-storage-pill")).toHaveTextContent("Drive Sync");
    expect(document.querySelectorAll("select")).toHaveLength(0);

    // 2. Start Saved Notes conversation directly from welcome/empty view
    const savedBtns = screen.getAllByRole("button", { name: /Saved Notes/i });
    fireEvent.click(savedBtns[0]!);

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Type a message…")).toBeInTheDocument();
    });

    // 3. Send first message & second message
    const composer = screen.getByPlaceholderText("Type a message…");
    fireEvent.change(composer, { target: { value: "First alpha message" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(screen.getByText("First alpha message")).toBeInTheDocument();
    });

    // 4. Reply workflow via 1-click inline button
    const replyBtn = screen.getByRole("button", { name: "Reply to message" });
    fireEvent.click(replyBtn);
    expect(screen.getByText("Replying to yourself")).toBeInTheDocument();

    fireEvent.change(composer, { target: { value: "Second quoted reply alpha" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(screen.getByText("Second quoted reply alpha")).toBeInTheDocument();
    });
    // Quoted preview shows "You" + original text inside bubble
    expect(screen.getAllByText("First alpha message").length).toBeGreaterThanOrEqual(2);

    // 5. Reaction toggle workflow
    const reactBtns = screen.getAllByRole("button", { name: "React to message" });
    fireEvent.click(reactBtns[0]!);
    const heartBtns = screen.getAllByRole("button", { name: "React Heart" });
    fireEvent.click(heartBtns[0]!);

    await waitFor(() => {
      const chip = screen.getByRole("button", { name: /❤️\s*1/i });
      expect(chip).toBeInTheDocument();
    });

    // 6. In-Thread Search with match counter & highlight marks
    fireEvent.click(screen.getByRole("button", { name: "Search in conversation" }));
    const searchInput = screen.getByLabelText("Filter messages in this thread");
    fireEvent.change(searchInput, { target: { value: "alpha" } });

    await waitFor(() => {
      expect(screen.getByText("1 / 2")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Next search match" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next search match" }));
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close thread search" }));

    // 7. Attach media file -> routes to Google Drive and shows Drive attachment preview
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();
    const videoFile = new File(["mock-mp4"], "vacation.mp4", { type: "video/mp4" });
    fireEvent.change(fileInput, { target: { files: [videoFile] } });

    await waitFor(() => {
      expect(screen.getByTestId("chat-attachment-video")).toBeInTheDocument();
    });
    expect(within(screen.getByTestId("chat-attachment-video")).getByText("Drive")).toBeInTheDocument();

    // 8. Voice / Video Call launches gracefully even when local camera/mic throws
    msgTestState.startCallError = true;
    fireEvent.click(screen.getByRole("button", { name: "Video call" }));

    await waitFor(() => {
      expect(screen.getByText(/Camera hardware not attached/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: "End call" }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "End call" })).toBeNull();
    });
  });

  it("switches storage pill to App Local when packaged as a desktop/mobile app build", async () => {
    (window as any).electronAPI = { platform: "win32" };
    render(<MessagesPage />);
    expect(screen.getByTestId("messages-storage-pill")).toHaveTextContent("App Local");
    expect(screen.getByText(/Media stored locally on device/i)).toBeInTheDocument();
  });
});
