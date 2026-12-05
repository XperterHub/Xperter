import gsap from "gsap";

const pendingCollapseCancels = new WeakMap<HTMLElement, () => void>();

function cancelPendingCollapse(container: HTMLElement): void {
  const cancel = pendingCollapseCancels.get(container);
  if (cancel) {
    pendingCollapseCancels.delete(container);
    cancel();
  }
}

/** Safely detects reduced-motion preference without crashing in SSR or JSDOM. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Smoothly expands a newly mounted Track panel with Xperter's Liquid Glass
 * settle curve and optional staggered row/field reveal.
 */
export function animateLiquidExpand(
  container: HTMLElement | null,
  options?: {
    itemSelector?: string;
    duration?: number;
    stagger?: number;
  },
): () => void {
  if (!container) return () => {};
  cancelPendingCollapse(container);

  const reduce = prefersReducedMotion();
  const duration = options?.duration ?? 0.42;
  const stagger = options?.stagger ?? 0.03;

  const ctx = gsap.context(() => {
    gsap.killTweensOf(container);

    if (reduce) {
      gsap.set(container, {
        clearProps: "height,opacity,transform,filter,overflow,pointerEvents",
      });
      if (options?.itemSelector) {
        gsap.set(container.querySelectorAll(options.itemSelector), {
          clearProps: "opacity,transform,filter",
        });
      }
      return;
    }

    gsap.set(container, { overflow: "hidden", pointerEvents: "auto" });
    gsap.fromTo(
      container,
      {
        height: 0,
        opacity: 0,
        y: -8,
        filter: "blur(6px)",
      },
      {
        height: "auto",
        opacity: 1,
        y: 0,
        filter: "blur(0px)",
        duration,
        ease: "power3.out",
        clearProps: "height,overflow,filter,transform,pointerEvents",
      },
    );

    if (options?.itemSelector) {
      const items = container.querySelectorAll(options.itemSelector);
      if (items.length > 0) {
        gsap.killTweensOf(items);
        gsap.fromTo(
          items,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: Math.max(0.24, duration - 0.1),
            stagger: Math.min(0.04, stagger),
            delay: 0.05,
            ease: "power2.out",
            clearProps: "transform",
          },
        );
      }
    }
  }, container);

  return () => ctx.revert();
}

/**
 * Smoothly collapses a Track panel before unmounting it.
 */
export function animateLiquidCollapse(
  container: HTMLElement | null,
  onComplete: () => void,
  duration = 0.18,
): void {
  if (!container) {
    onComplete();
    return;
  }
  cancelPendingCollapse(container);
  if (prefersReducedMotion()) {
    onComplete();
    return;
  }

  let settled = false;
  let timerId: number | undefined;
  const finishOnce = () => {
    if (settled) return;
    settled = true;
    if (timerId !== undefined) window.clearTimeout(timerId);
    pendingCollapseCancels.delete(container);
    onComplete();
  };

  pendingCollapseCancels.set(container, () => {
    settled = true;
    if (timerId !== undefined) window.clearTimeout(timerId);
  });

  if (typeof window !== "undefined") {
    timerId = window.setTimeout(finishOnce, Math.round(duration * 1000) + 80);
  }

  gsap.killTweensOf(container);
  gsap.set(container, { overflow: "hidden", pointerEvents: "none" });
  gsap.to(container, {
    height: 0,
    opacity: 0,
    y: -6,
    filter: "blur(4px)",
    duration,
    ease: "power2.in",
    onComplete: finishOnce,
  });
}

/**
 * Slides a Liquid Glass segmented-control active pill cleanly with a droplet settle.
 */
export function animateLiquidPill(
  pillEl: HTMLElement | null,
  index: number,
  immediate = false,
): () => void {
  if (!pillEl) return () => {};

  const targetX = index * 100;
  if (immediate || prefersReducedMotion()) {
    gsap.killTweensOf(pillEl);
    gsap.set(pillEl, {
      xPercent: targetX,
      scaleX: 1,
      scaleY: 1,
    });
    return () => {};
  }

  const ctx = gsap.context(() => {
    gsap.killTweensOf(pillEl);
    const tl = gsap.timeline();
    tl.to(pillEl, {
      xPercent: targetX,
      scaleX: 1.06,
      scaleY: 0.94,
      duration: 0.22,
      ease: "power2.out",
    }).to(pillEl, {
      scaleX: 1,
      scaleY: 1,
      duration: 0.3,
      ease: "back.out(2.1)",
    });
  }, pillEl);

  return () => ctx.revert();
}

/**
 * Morphs container height and crossfades swapped mode content horizontally
 * using GSAP Liquid Glass physics (no height:0 flicker).
 */
export function animateLiquidModeSwap(
  container: HTMLElement | null,
  options?: {
    prevHeight?: number | null;
    direction?: number;
    stageSelector?: string;
    itemSelector?: string;
    duration?: number;
  },
): () => void {
  if (!container) return () => {};
  cancelPendingCollapse(container);

  const reduce = prefersReducedMotion();
  const duration = options?.duration ?? 0.42;
  const direction = options?.direction ?? 1;
  const stageEl = options?.stageSelector
    ? (container.querySelector(options.stageSelector) as HTMLElement | null)
    : container;

  if (reduce) {
    gsap.set(container, { clearProps: "height,overflow,opacity,transform,filter" });
    if (stageEl) {
      gsap.set(stageEl, { clearProps: "opacity,transform,filter" });
    }
    if (options?.itemSelector) {
      gsap.set(container.querySelectorAll(options.itemSelector), {
        clearProps: "opacity,transform",
      });
    }
    return () => {};
  }

  const ctx = gsap.context(() => {
    gsap.killTweensOf(container);

    const prevH = options?.prevHeight ?? 0;
    const nextH = container.scrollHeight;
    if (prevH > 0 && nextH > 0 && Math.abs(nextH - prevH) > 2) {
      gsap.fromTo(
        container,
        { height: prevH, overflow: "hidden" },
        {
          height: nextH,
          duration: Math.max(0.32, duration - 0.04),
          ease: "power3.out",
          clearProps: "height,overflow",
        },
      );
    } else {
      gsap.set(container, { clearProps: "height,overflow" });
    }

    if (stageEl) {
      gsap.killTweensOf(stageEl);
      gsap.fromTo(
        stageEl,
        {
          opacity: 0,
          x: direction * 18,
          scale: 0.985,
          filter: "blur(6px)",
        },
        {
          opacity: 1,
          x: 0,
          scale: 1,
          filter: "blur(0px)",
          duration,
          ease: "power3.out",
          clearProps: "transform,filter,opacity",
        },
      );
    }

    if (options?.itemSelector) {
      const items = container.querySelectorAll(options.itemSelector);
      if (items.length > 0) {
        gsap.killTweensOf(items);
        gsap.fromTo(
          items,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: Math.max(0.24, duration - 0.1),
            stagger: 0.032,
            delay: 0.03,
            ease: "power2.out",
            clearProps: "transform,opacity",
          },
        );
      }
    }
  }, container);

  return () => ctx.revert();
}
