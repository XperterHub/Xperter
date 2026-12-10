import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import gsap from "gsap";
import { SilkBackground } from "@/components/SilkBackground";
import { BrandMark } from "@/components/BrandMark";
import { SettingsControl } from "@/components/SettingsControl";
import { useAuthState } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Xperter — Liquid glass workspace" },
      {
        name: "description",
        content:
          "A chrome-and-glass workspace uniting Cloud Drive uploads, Task Matrix planning, encrypted Document Vault, and Track finances.",
      },
      { property: "og:title", content: "Xperter — Liquid glass workspace" },
      {
        property: "og:description",
        content:
          "A chrome-and-glass workspace uniting Cloud Drive uploads, Task Matrix planning, encrypted Document Vault, and Track finances.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const rootRef = useRef<HTMLDivElement>(null);
  const navPillRef = useRef<HTMLElement>(null);
  const { user } = useAuthState();

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".animate-rise",
        { opacity: 0, y: 18, filter: "blur(6px)" },
        {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          duration: 0.9,
          stagger: 0.12,
          ease: "power3.out",
        }
      );
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="min-h-dvh overflow-hidden text-foreground">
      <SilkBackground />

      {/* Top Navigation Bar — Combined Nav Pill */}
      <header className="fixed inset-x-0 top-0 z-50 mx-auto flex max-w-7xl items-center justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 sm:px-6 sm:py-4 lg:px-10 lg:py-5">
        <nav
          ref={navPillRef}
          className="glass flex max-w-[calc(100vw-1.5rem)] items-center gap-1.5 rounded-full p-1.5 pl-2 text-xs sm:gap-2 sm:text-sm"
        >
          <BrandMark />
          <span aria-hidden="true" className="h-4 w-px bg-glass-edge" />
          <Link
            to={user ? "/welcome" : "/sign-in"}
            className="liquid-press whitespace-nowrap rounded-full px-3.5 py-1.5 hover:bg-glass-strong md:px-4 md:py-2"
          >
            {user ? "Account" : "Sign in"}
          </Link>
          <SettingsControl
            className="h-9.5 w-9.5"
            side="bottom"
            align="end"
            sideOffset={12}
          />
        </nav>
      </header>

      {/* Focused Single-Screen Hero Section */}
      <section className="relative mx-auto flex min-h-dvh max-w-7xl flex-col items-center justify-center px-4 pt-24 pb-[max(3.5rem,env(safe-area-inset-bottom))] sm:px-8 sm:pb-16 lg:px-10">
        <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center rounded-[1.75rem] border border-solid border-glass-edge px-5 py-8 text-center sm:rounded-[2.25rem] sm:px-12 sm:py-14">
          <h1 className="animate-rise text-2xl font-light tracking-[-0.03em] leading-[1.2] sm:text-4xl md:text-[2.75rem] lg:text-[3.25rem]">
            <span className="block lg:whitespace-nowrap">
              Cloud Drive, Task Matrix, Vault &amp; Track
            </span>
            <span className="mt-1.5 block text-muted-foreground lg:whitespace-nowrap">
              unified in one distraction-free liquid workspace.
            </span>
          </h1>

          <div className="animate-rise mt-8 flex items-center justify-center">
            <Link
              to={user ? "/app/page-2" : "/sign-in"}
              className="btn-ink liquid-press inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium"
            >
              <span>Launch workspace</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
