import gsap from "gsap";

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
  if (!container || prefersReducedMotion()) {
    onComplete();
    return;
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
    onComplete,
  });
}
