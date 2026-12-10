export interface LagShieldEventDetail {
  active: boolean;
  label?: string;
}

export const LAG_SHIELD_EVENT = "xperter-lag-shield";

/**
 * Yields control to the main thread using `scheduler.yield()` when available,
 * falling back cleanly to a zero-delay macrotask for broader runtime support.
 */
export async function yieldToMain(): Promise<void> {
  if (typeof window !== "undefined") {
    const win = window as unknown as {
      scheduler?: { yield?: () => Promise<void> };
    };
    if (win.scheduler && typeof win.scheduler.yield === "function") {
      await win.scheduler.yield();
      return;
    }
  }
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Emits a workspace-wide loading shield signal during heavy computations
 * (e.g., batch file processing or chart layout passes).
 */
export function emitLoadingShield(active: boolean, label?: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<LagShieldEventDetail>(LAG_SHIELD_EVENT, {
      detail: { active, ...(label ? { label } : {}) },
    }),
  );
}

/**
 * Determines whether a main-thread frame delta indicates visible UI lag
 * while ignoring browser tab backgrounding/restoration stalls.
 */
export function shouldTriggerLagShieldFromDelta(
  deltaMs: number,
  isHiddenOrReturning: boolean,
  thresholdMs = 140,
): boolean {
  if (isHiddenOrReturning || !Number.isFinite(deltaMs)) return false;
  return deltaMs >= thresholdMs;
}

/**
 * Observes main-thread long tasks via PerformanceObserver (zero continuous polling)
 * paired with on-demand rAF settling bursts to detect and mask UI frame lag.
 */
export function observeMainThreadLag(options: {
  onLagDetected: (reasonLabel?: string) => void;
  onSettled: () => void;
  longTaskThresholdMs?: number;
  frameStallThresholdMs?: number;
}): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const longTaskThreshold = options.longTaskThresholdMs ?? 110;
  const frameStallThreshold = options.frameStallThresholdMs ?? 140;

  let disposed = false;
  let lastVisibilityChangeAt = 0;
  let rafId = 0;
  let probeActive = false;
  let consecutiveSmoothFrames = 0;
  let lagCurrentlyActive = false;

  const isRecentlyHidden = () =>
    document.visibilityState !== "visible" || performance.now() - lastVisibilityChangeAt < 750;

  const stopProbe = () => {
    probeActive = false;
    if (rafId && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const triggerLag = (label?: string) => {
    if (disposed || isRecentlyHidden()) return;
    if (!lagCurrentlyActive) {
      lagCurrentlyActive = true;
      options.onLagDetected(label);
    }
    consecutiveSmoothFrames = 0;
    startSettleProbe();
  };

  const startSettleProbe = () => {
    if (disposed || probeActive || typeof window.requestAnimationFrame !== "function") {
      return;
    }
    probeActive = true;
    let prevTs = performance.now();
    let probeTicks = 0;

    const step = (nowTs: number) => {
      if (disposed || !probeActive) return;
      const delta = nowTs - prevTs;
      prevTs = nowTs;
      probeTicks++;

      if (shouldTriggerLagShieldFromDelta(delta, isRecentlyHidden(), frameStallThreshold)) {
        triggerLag("Optimizing view…");
      } else if (delta < 50) {
        consecutiveSmoothFrames++;
      } else {
        consecutiveSmoothFrames = 0;
      }

      if (lagCurrentlyActive && consecutiveSmoothFrames >= 2) {
        lagCurrentlyActive = false;
        stopProbe();
        options.onSettled();
        return;
      }

      // Bounded interaction burst window when no lag escalated (~18 frames max)
      if (!lagCurrentlyActive && probeTicks >= 18) {
        stopProbe();
        return;
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
  };

  const onVisibilityChange = () => {
    lastVisibilityChangeAt = performance.now();
    if (document.visibilityState !== "visible") {
      stopProbe();
      if (lagCurrentlyActive) {
        lagCurrentlyActive = false;
        options.onSettled();
      }
    }
  };

  const onInteractiveBurst = () => {
    if (!isRecentlyHidden()) {
      startSettleProbe();
    }
  };

  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pointerdown", onInteractiveBurst, { passive: true });
  window.addEventListener("resize", onInteractiveBurst, { passive: true });

  let perfObserver: PerformanceObserver | null = null;
  if (typeof PerformanceObserver !== "undefined") {
    try {
      const supported = PerformanceObserver.supportedEntryTypes ?? [];
      if (supported.includes("longtask")) {
        perfObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.duration >= longTaskThreshold) {
              triggerLag("Smoothing frame load…");
              break;
            }
          }
        });
        perfObserver.observe({ entryTypes: ["longtask"] });
      }
    } catch {
      perfObserver = null;
    }
  }

  return () => {
    disposed = true;
    stopProbe();
    perfObserver?.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("pointerdown", onInteractiveBurst);
    window.removeEventListener("resize", onInteractiveBurst);
  };
}
