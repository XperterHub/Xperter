import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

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
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/lib/auth", () => ({
  useAuthState: () => ({
    user: {
      uid: "resp_test_uid",
      lumenId: "LMN-RESP1",
      name: "Eshwaran",
      email: "eshwaran@gmail.com",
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

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Route as CloudupRoute } from "@/routes/app.page-2";
import { Route as AccountRoute } from "@/routes/welcome";
import { TodoView } from "@/components/task-page";
import { DailySpendChart } from "@/components/track-page/TrackCharts";

const CloudupPage = (CloudupRoute as unknown as { component: React.ComponentType }).component;
const AccountPage = (AccountRoute as unknown as { component: React.ComponentType }).component;

describe("Mobile & Tablet Aspect Ratio Adaptability", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("configures viewport-fit=cover, safe-area shell rules, and mobile zoom guards", () => {
    const rootTsx = fs.readFileSync(path.resolve("src/routes/__root.tsx"), "utf8");
    const appTsx = fs.readFileSync(path.resolve("src/routes/app.tsx"), "utf8");
    const stylesCss = fs.readFileSync(path.resolve("src/styles.css"), "utf8");

    expect(rootTsx).toContain("viewport-fit=cover");
    expect(appTsx).toContain("env(safe-area-inset-top)");
    expect(appTsx).toContain("env(safe-area-inset-bottom)");
    expect(stylesCss).toContain("overscroll-behavior-x: none");
    expect(stylesCss).toContain("-webkit-tap-highlight-color: transparent");
    expect(stylesCss).toContain("(max-width: 767px) and (pointer: coarse)");
  });

  it("constrains DialogContent safely inside mobile & tablet viewports with vertical scroll", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Responsive Modal</DialogTitle>
          <div>Body</div>
        </DialogContent>
      </Dialog>,
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("max-h-[88dvh]");
    expect(dialog.className).toContain("overflow-y-auto");
    expect(dialog.className).toContain("w-[min(calc(100vw-1.5rem),32rem)]");
  });

  it("enables md tablet Bento splits across Account, Cloudup, Task and safe mobile chart sizing", () => {
    Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: 375 });

    const { unmount: unmountAccount } = render(<AccountPage />);
    const accountRoot = screen.getByTestId("account-page-root");
    expect(accountRoot.innerHTML).toContain("md:grid-cols-12");
    expect(accountRoot.className).toContain("env(safe-area-inset-bottom)");
    unmountAccount();

    const { unmount: unmountCloudup } = render(<CloudupPage />);
    const cloudupRoot = screen.getByTestId("cloudup-page-root");
    expect(cloudupRoot.innerHTML).toContain("md:grid-cols-12");
    expect(cloudupRoot.className).toContain("pt-16");
    expect(cloudupRoot.className).toContain("lg:pl-20");
    unmountCloudup();

    const { unmount: unmountTask } = render(<TodoView />);
    const taskRoot = screen.getByTestId("task-page-root");
    expect(taskRoot.innerHTML).toContain("md:grid-cols-12");
    unmountTask();

    const { container } = render(
      <DailySpendChart
        data={[{ day: "1", date: "2026-12-01", spent: 120, balanceLeft: 9880, invested: 0 }]}
        currencySymbol="₹"
      />,
    );
    const chartWrap = container.firstElementChild as HTMLElement;
    expect(chartWrap.className).toContain("h-[240px]");
    expect(chartWrap.className).toContain("sm:h-[280px]");
    expect(chartWrap.className).toContain("lg:h-[320px]");
  });
});
