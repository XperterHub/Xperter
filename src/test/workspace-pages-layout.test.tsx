import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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

vi.mock("@/lib/auth", () => ({
  useAuthState: () => ({
    user: {
      uid: "test_workspace_uid_01",
      lumenId: "nagaraj_test",
      name: "Eshwaran",
      email: "nagarajamutha0@gmail.com",
      photoURL: "",
    },
    authReady: true,
    loading: false,
  }),
  signOut: vi.fn(),
  checkUsernameAvailability: vi.fn(async (id: string) => ({
    available: true,
    normalized: id,
    message: "Available",
  })),
  updateUserProfile: vi.fn(async (u: any) => u),
}));

import { Route as CloudupRoute } from "@/routes/app.page-2";
import { Route as AccountRoute } from "@/routes/welcome";
import { TodoView } from "@/components/task-page";
import { loadPersonalDetails } from "@/lib/google-drive-vault";
import { loadTrackState } from "@/lib/track-tracker";

const CloudupPage = (CloudupRoute as unknown as { component: React.ComponentType }).component;
const AccountPage = (AccountRoute as unknown as { component: React.ComponentType }).component;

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
    const syncBtn = screen.getByTestId("connect-google-drive-btn");
    expect(syncBtn).toBeInTheDocument();
    expect(syncBtn.className).toContain("sync-pill-btn");
    expect(syncBtn.querySelector(".sync-arrow-icon")).not.toBeNull();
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

  it("renders Account (/welcome) as master profile hub with Personal Details, Mobile/Emails, and shifted Track settings", async () => {
    render(<AccountPage />);

    expect(screen.getByTestId("account-page-root")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Account" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Personal Details" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Monthly Income" })).toBeInTheDocument();
    expect(screen.queryByText(/This name will be visible to your contacts/i)).toBeNull();
    expect(screen.queryByText(/renames left \(2w\)/i)).toBeNull();

    // Update Master Personal Details (Mobile, Work Email, Address)
    fireEvent.change(screen.getByLabelText("Mobile Number"), {
      target: { value: "+91 98400 11223" },
    });
    fireEvent.change(screen.getByLabelText("Work Email"), {
      target: { value: "eshwaran@corp.in" },
    });
    fireEvent.change(screen.getByLabelText("Address"), {
      target: { value: "Chennai, TN" },
    });
    fireEvent.click(screen.getByTestId("save-personal-details-btn"));

    const savedDetails = loadPersonalDetails("test_workspace_uid_01", "Eshwaran");
    expect(savedDetails.mobileNumber).toBe("+91 98400 11223");
    expect(savedDetails.workEmail).toBe("eshwaran@corp.in");
    expect(savedDetails.residentialAddress).toBe("Chennai, TN");

    // Shifted Monthly Salary & Currency controls work from Account and persist for Track
    fireEvent.change(screen.getByLabelText(/Monthly Salary/i), {
      target: { value: "25000" },
    });
    fireEvent.click(screen.getByTestId("save-income-btn"));
    fireEvent.click(screen.getByRole("radio", { name: "$" }));

    expect(screen.getByTestId("profile-annual-salary")).toHaveTextContent("$300,000");
    const updatedTrack = loadTrackState();
    expect(updatedTrack.profile.monthlySalary).toBe(25000);
    expect(updatedTrack.settings.currencySymbol).toBe("$");
  });
});
