import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

if (typeof Element !== "undefined" && !Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
}

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
  Link: ({ children, to, ...rest }: any) => (
    <a href={typeof to === "string" ? to : "/"} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock("@/lib/auth", () => ({
  useAuthState: () => ({
    user: {
      uid: "test_halo_uid",
      lumenId: "test_halo_user",
      name: "Test User",
      email: "test@example.com",
      photoURL: "",
    },
    authReady: true,
    loading: false,
  }),
}));

import { TodoView, loadSavedTodos, playAlarmSound } from "@/components/task-page";
import { loadHaloState } from "@/lib/halo-store";
import { Route as HaloRoute } from "@/routes/app.page-6";

const HaloPage = (HaloRoute as unknown as { component: React.ComponentType }).component;

describe("Task Custom Alarm Dropdown & Zero Fake Tasks", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("starts with zero fake hardcoded tasks when storage is empty", () => {
    expect(loadSavedTodos()).toEqual([]);
  });

  it("exposes custom alarm add button inside the dropdown box and supports uploading & playing custom audio", async () => {
    const playMock = vi.fn().mockResolvedValue(undefined);
    const audioSpy = vi.fn(function AudioMock() {
      return {
        volume: 1,
        currentTime: 0,
        play: playMock,
        pause: vi.fn(),
      };
    });
    vi.stubGlobal("Audio", audioSpy);

    render(<TodoView />);

    // Open Task Settings popover
    fireEvent.click(screen.getByRole("button", { name: "Task Settings" }));

    // Open Alarm Ringtone dropdown box
    const trigger = await screen.findByTestId("alarm-ringtone-trigger");
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
    fireEvent.keyDown(trigger, { key: "Enter" });

    // Custom add button lives inside the dropdown box
    const addCustomBtn = await screen.findByTestId("add-custom-ringtone-btn");
    expect(addCustomBtn).toBeInTheDocument();

    // Simulate uploading a custom audio tone
    const audioFile = new File(["ID3_AUDIO_BYTES"], "morning_bell.mp3", {
      type: "audio/mpeg",
    });
    const fileInput = screen.getByTestId("custom-ringtone-file-input") as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [audioFile] } });

    await waitFor(() => {
      expect(screen.getByTestId("alarm-ringtone-trigger")).toHaveTextContent("morning bell");
    });

    // Verify playback runs for custom tone without falling back to empty
    playAlarmSound(
      JSON.parse(window.localStorage.getItem("lumen.task.settings.v1")!).ringtone,
      0.8,
    );
    await waitFor(() => {
      expect(audioSpy).toHaveBeenCalled();
    });
  });
});

describe("Halo (/app/page-6) Functional Focus & Notes Workspace", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts blank with zero fake sessions or notes and persists real activity", async () => {
    expect(loadHaloState("test_halo_uid")).toEqual({
      durations: { focus: 25, shortBreak: 5, longBreak: 15 },
      sessions: [],
      notes: [],
    });

    render(<HaloPage />);

    expect(screen.getByTestId("halo-page-root")).toBeInTheDocument();
    expect(screen.queryByText(/Coming soon/i)).toBeNull();
    expect(screen.getByTestId("halo-today-focus")).toHaveTextContent("0m");
    expect(screen.getByTestId("halo-session-count")).toHaveTextContent("0");
    expect(screen.getByTestId("halo-note-count")).toHaveTextContent("0");

    // Log a real focus session
    fireEvent.change(screen.getByLabelText("Session target"), {
      target: { value: "API architecture review" },
    });
    fireEvent.click(screen.getByTestId("halo-complete-session-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("halo-today-focus")).toHaveTextContent("25m");
      expect(screen.getByTestId("halo-session-count")).toHaveTextContent("1");
    });
    expect(screen.getByText("API architecture review")).toBeInTheDocument();

    // Add, pin, filter, and delete a note
    fireEvent.change(screen.getByLabelText("Note title"), {
      target: { value: "Release checklist" },
    });
    fireEvent.change(screen.getByLabelText("Note content"), {
      target: { value: "Verify Drive token & alarms" },
    });
    fireEvent.click(screen.getByTestId("halo-save-note-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("halo-note-count")).toHaveTextContent("1");
    });
    expect(screen.getByText("Release checklist")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pin note" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete note" }));

    await waitFor(() => {
      expect(screen.getByTestId("halo-note-count")).toHaveTextContent("0");
    });
  });
});
