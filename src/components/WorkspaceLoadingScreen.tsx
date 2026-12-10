import { BrandIcon } from "@/components/BrandMark";

interface WorkspaceLoadingScreenProps {
  visible: boolean;
  label?: string;
}

/**
 * Full-viewport Liquid Glass loading shield that masks heavy layout transitions,
 * lazy route chunk loads, and main-thread lag spikes behind a frosted backdrop.
 */
export function WorkspaceLoadingScreen({
  visible,
  label = "Loading workspace…",
}: WorkspaceLoadingScreenProps) {
  if (!visible) return null;

  return (
    <div
      data-testid="workspace-loading-screen"
      role="status"
      aria-live="polite"
      className="workspace-lag-shield fixed inset-0 z-[95] flex flex-col items-center justify-center px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl select-none"
    >
      <div className="glass box-lens-open flex w-full max-w-[280px] flex-col items-center gap-4 rounded-[1.75rem] border border-glass-edge px-6 py-6 text-center shadow-2xl sm:max-w-[300px]">
        <div className="relative flex h-14 w-14 items-center justify-center">
          <progress aria-label={label} className="loading-spinner" />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <BrandIcon size={24} />
          </span>
        </div>

        <div className="w-full space-y-2.5">
          <p className="font-sans text-xs font-medium tracking-tight text-foreground sm:text-sm">
            {label}
          </p>
          <progress
            aria-label="Workspace loading progress"
            max={100}
            className="xperter-progress-bar h-1.5 w-full"
          />
        </div>
      </div>
    </div>
  );
}
