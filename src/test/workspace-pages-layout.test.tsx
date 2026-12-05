import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock("@/lib/auth", () => ({
  useAuthState: () => ({
    user: {
      uid: "test_workspace_uid_01",
      lumenId: "nagaraj_test",
      name: "Eshwaran",
      email: "nagarajamutha0@gmail.com",
      photoURL: "",
    },
    loading: false,
  }),
}));

import { Route as CloudupRoute } from "@/routes/app.page-2";
import { TodoView } from "@/components/task-page";

const CloudupPage = (CloudupRoute as unknown as { component: React.ComponentType }).component;

describe("Unified Bento Workspace Pages (Cloudup & Task)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders Cloudup (/app/page-2) inside unified max-w-[1280px] Bento layout with Storage Quota, Dropzone & Tracked Files", async () => {
    render(<CloudupPage />);

    const root = screen.getByTestId("cloudup-page-root");
    expect(root).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Cloud Uploading" })).toBeInTheDocument();
    expect(screen.getByTestId("connect-google-drive-btn")).toBeInTheDocument();
    expect(screen.getByTestId("rename-cloud-folder-btn")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Storage Quota" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tracked Files" })).toBeInTheDocument();
    expect(screen.getByText("Drive Root:")).toBeInTheDocument();
    expect(screen.queryByText(/Auto-routes Pictures/i)).toBeNull();
    expect(screen.queryByText(/Connect Google Drive to sync/i)).toBeNull();
    expect(screen.getAllByText("Browse Files")).toHaveLength(1);

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();
    const samplePdf = new File(["hello pdf"], "invoice.pdf", { type: "application/pdf" });
    fireEvent.change(fileInput, { target: { files: [samplePdf] } });

    await waitFor(() => {
      expect(screen.getByText(/Upload Queue \(1 file\)/i)).toBeInTheDocument();
    });
    expect(screen.getByText("invoice.pdf")).toBeInTheDocument();
  });

  it("renders Task Matrix (/app/page-3) without verbose filler copy and uses styled dropdown inside Edit Task", async () => {
    render(<TodoView />);

    const root = screen.getByTestId("task-page-root");
    expect(root).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Task Matrix" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Auto Plan" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Task Settings" })).toBeInTheDocument();
    expect(screen.queryByText(/Organize tasks, recurring habits/i)).toBeNull();
    expect(screen.queryByText(/Splits schedules, habits & times/i)).toBeNull();

    const quickInput = screen.getByPlaceholderText(/Add task directly/i);
    fireEvent.change(quickInput, { target: { value: "Review architecture docs" } });
    fireEvent.submit(quickInput.closest("form") as HTMLFormElement);

    await waitFor(() => {
      expect(screen.getByText("Review architecture docs")).toBeInTheDocument();
    });

    // Open Edit Task modal and verify zero native <select> elements remain
    fireEvent.click(screen.getAllByTitle("Edit task")[0]!);
    expect(screen.getByRole("heading", { name: "Edit Task" })).toBeInTheDocument();
    expect(document.querySelector("select")).toBeNull();
    expect(screen.getByRole("button", { name: "Edit task priority" })).toBeInTheDocument();
  });
});
