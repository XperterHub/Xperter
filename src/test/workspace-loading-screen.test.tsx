import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceLoadingScreen } from "@/components/WorkspaceLoadingScreen";
import {
  emitLoadingShield,
  LAG_SHIELD_EVENT,
  observeMainThreadLag,
  shouldTriggerLagShieldFromDelta,
  yieldToMain,
  type LagShieldEventDetail,
} from "@/lib/lag-monitor";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => () => ({}),
  Link: ({ children, to, ...props }: { children: React.ReactNode; to: string }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  Outlet: () => <div data-testid="app-outlet">Workspace Content</div>,
  useRouterState: () => "/app/page-2",
}));

vi.mock("@/components/SilkBackground", () => ({
  SilkBackground: () => null,
}));

vi.mock("@/components/SettingsControl", () => ({
  SettingsControl: () => <button type="button">Settings</button>,
}));

vi.mock("@/components/WorkspaceInboxControl", () => ({
  WorkspaceInboxControl: () => <button type="button">Inbox</button>,
}));

import { AppShell } from "@/routes/app";

describe("lag-monitor utilities", () => {
  it("flags genuine frame stalls and ignores background tab jumps", () => {
    expect(shouldTriggerLagShieldFromDelta(180, false)).toBe(true);
    expect(shouldTriggerLagShieldFromDelta(65, false)).toBe(false);
    expect(shouldTriggerLagShieldFromDelta(450, true)).toBe(false);
    expect(shouldTriggerLagShieldFromDelta(Number.NaN, false)).toBe(false);
  });

  it("yields to main thread cleanly and dispatches LAG_SHIELD_EVENT", async () => {
    await expect(yieldToMain()).resolves.toBeUndefined();

    const received: LagShieldEventDetail[] = [];
    const listener = (event: Event) => {
      received.push((event as CustomEvent<LagShieldEventDetail>).detail);
    };
    window.addEventListener(LAG_SHIELD_EVENT, listener);

    emitLoadingShield(true, "Processing receipts…");
    emitLoadingShield(false);

    window.removeEventListener(LAG_SHIELD_EVENT, listener);
    expect(received).toEqual([
      { active: true, label: "Processing receipts…" },
      { active: false },
    ]);
  });

  it("triggers lag detection on PerformanceObserver longtask and settles on smooth frames", () => {
    const origPerfObserver = globalThis.PerformanceObserver;
    const origRaf = window.requestAnimationFrame;
    const origCancelRaf = window.cancelAnimationFrame;

    let observerCallback: ((list: { getEntries: () => Array<{ duration: number }> }) => void) | null = null;
    class MockPerformanceObserver {
      static supportedEntryTypes = ["longtask"];
      constructor(cb: (list: { getEntries: () => Array<{ duration: number }> }) => void) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {}
    }

    const rafCallbacks: FrameRequestCallback[] = [];
    window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    }) as typeof window.requestAnimationFrame;
    window.cancelAnimationFrame = vi.fn();
    (globalThis as unknown as { PerformanceObserver: unknown }).PerformanceObserver =
      MockPerformanceObserver;

    const onLagDetected = vi.fn();
    const onSettled = vi.fn();
    const dispose = observeMainThreadLag({
      onLagDetected,
      onSettled,
      longTaskThresholdMs: 110,
    });

    try {
      expect(observerCallback).not.toBeNull();
      observerCallback!({ getEntries: () => [{ duration: 165 }] });
      expect(onLagDetected).toHaveBeenCalledTimes(1);

      const t0 = performance.now();
      const cb1 = rafCallbacks.shift();
      cb1?.(t0 + 16);
      const cb2 = rafCallbacks.shift();
      cb2?.(t0 + 32);
      expect(onSettled).toHaveBeenCalledTimes(1);
    } finally {
      dispose();
      globalThis.PerformanceObserver = origPerfObserver;
      window.requestAnimationFrame = origRaf;
      window.cancelAnimationFrame = origCancelRaf;
    }
  });
});

describe("WorkspaceLoadingScreen & AppShell lag shield", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("renders accessible native <progress> controls without tabindex when visible", () => {
    const { rerender } = render(<WorkspaceLoadingScreen visible={false} />);
    expect(screen.queryByTestId("workspace-loading-screen")).toBeNull();

    rerender(<WorkspaceLoadingScreen visible label="Smoothing frame load…" />);
    const shield = screen.getByTestId("workspace-loading-screen");
    expect(shield.getAttribute("role")).toBe("status");
    expect(shield.getAttribute("aria-live")).toBe("polite");
    expect(screen.getByText("Smoothing frame load…")).toBeTruthy();

    const progressElements = shield.querySelectorAll("progress");
    expect(progressElements.length).toBe(2);
    for (const el of progressElements) {
      expect(el.hasAttribute("tabindex")).toBe(false);
    }
  });

  it("shows Liquid Glass shield on lag events, hides main with aria-hidden, and honors minimum hold", () => {
    const { container } = render(<AppShell />);
    const main = container.querySelector("main");
    expect(main).not.toBeNull();
    expect(screen.queryByTestId("workspace-loading-screen")).toBeNull();
    expect(main!.getAttribute("aria-hidden")).toBe("false");

    act(() => {
      emitLoadingShield(true, "Syncing Drive…");
    });

    expect(screen.getByTestId("workspace-loading-screen")).toBeTruthy();
    expect(screen.getByText("Syncing Drive…")).toBeTruthy();
    expect(main!.getAttribute("aria-hidden")).toBe("true");

    act(() => {
      emitLoadingShield(false);
    });
    // Minimum hold retains overlay briefly to avoid flicker
    expect(screen.getByTestId("workspace-loading-screen")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(420);
    });
    expect(screen.queryByTestId("workspace-loading-screen")).toBeNull();
    expect(main!.getAttribute("aria-hidden")).toBe("false");
  });
});
