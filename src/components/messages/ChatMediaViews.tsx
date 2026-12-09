import { useEffect, useState } from "react";
import { Cloud, Download, ExternalLink, FileText, HardDrive, Music2, Video } from "lucide-react";
import {
  detectChatMediaKind,
  parseChatMediaUri,
  resolveChatMediaPlayback,
  type ResolvedChatMediaPlayback,
} from "@/lib/chat-media-storage";

export function useResolvedChatMedia(
  rawUrl?: string | null,
  fallbackMime = "application/octet-stream",
): ResolvedChatMediaPlayback {
  const [resolved, setResolved] = useState<ResolvedChatMediaPlayback>(() => {
    const parsed = parseChatMediaUri(rawUrl);
    return {
      src: parsed.isInline ? (rawUrl || null) : null,
      mimeType: parsed.mimeType || fallbackMime,
      storageTarget: parsed.driveFileId ? "google_drive" : "local_device",
      ...(parsed.driveFileId ? { driveFileId: parsed.driveFileId } : {}),
      ...(parsed.webViewLink ? { webViewLink: parsed.webViewLink } : {}),
    };
  });

  useEffect(() => {
    let active = true;
    void resolveChatMediaPlayback(rawUrl, fallbackMime).then((next) => {
      if (active) setResolved(next);
    });
    return () => {
      active = false;
    };
  }, [rawUrl, fallbackMime]);

  return resolved;
}

export function ChatAttachmentPreview({
  name,
  size,
  url,
  isImage,
  onOpenImage,
}: {
  name: string;
  size: string;
  url: string;
  isImage: boolean;
  onOpenImage?: (resolvedUrl: string, title: string) => void;
}) {
  const resolved = useResolvedChatMedia(url);
  const kind = isImage ? "image" : detectChatMediaKind(name, resolved.mimeType);
  const storageLabel = resolved.storageTarget === "google_drive" ? "Drive" : "Device";

  const triggerDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const href = resolved.src || resolved.webViewLink;
    if (!href) return;
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    if (!resolved.src && resolved.webViewLink) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (kind === "image" && resolved.src) {
    return (
      <div
        data-testid="chat-attachment-image"
        className="group/media relative mb-2 overflow-hidden rounded-2xl border border-glass-edge bg-background/20"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenImage?.(resolved.src!, name);
          }}
          className="block w-full cursor-pointer text-left"
        >
          <img
            src={resolved.src}
            alt={name}
            className="max-h-60 w-full object-cover transition-transform duration-300 group-hover/media:scale-[1.02]"
          />
        </button>
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[10px] opacity-80">
          <span className="truncate font-medium">{name} · {size}</span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-background/25 px-2 py-0.5 font-medium">
            {resolved.storageTarget === "google_drive" ? (
              <Cloud className="h-2.5 w-2.5" />
            ) : (
              <HardDrive className="h-2.5 w-2.5" />
            )}
            {storageLabel}
          </span>
        </div>
      </div>
    );
  }

  if (kind === "video") {
    return (
      <div
        data-testid="chat-attachment-video"
        onClick={(e) => e.stopPropagation()}
        className="mb-2 overflow-hidden rounded-2xl border border-glass-edge bg-background/25"
      >
        {resolved.src ? (
          <video
            controls
            playsInline
            preload="metadata"
            src={resolved.src}
            className="max-h-64 w-full bg-black/40 object-contain"
          />
        ) : (
          <div className="flex items-center gap-2.5 p-3 text-xs">
            <Video className="h-4 w-4 shrink-0" />
            <span className="truncate">{name}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 text-[10px] opacity-80">
          <span className="truncate font-medium">{name} · {size}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-background/25 px-2 py-0.5 font-medium">
              {resolved.storageTarget === "google_drive" ? (
                <Cloud className="h-2.5 w-2.5" />
              ) : (
                <HardDrive className="h-2.5 w-2.5" />
              )}
              {storageLabel}
            </span>
            {resolved.webViewLink && (
              <a
                href={resolved.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open in Google Drive"
                className="hover:opacity-100"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (kind === "audio") {
    return (
      <div
        data-testid="chat-attachment-audio"
        onClick={(e) => e.stopPropagation()}
        className="mb-2 w-full min-w-[min(210px,100%)] space-y-2 rounded-2xl border border-glass-edge bg-background/20 p-3 text-xs sm:min-w-[230px]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Music2 className="h-4 w-4 shrink-0 opacity-85" />
            <span className="truncate font-medium">{name}</span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-background/25 px-2 py-0.5 text-[10px] font-medium">
            {resolved.storageTarget === "google_drive" ? (
              <Cloud className="h-2.5 w-2.5" />
            ) : (
              <HardDrive className="h-2.5 w-2.5" />
            )}
            {storageLabel}
          </span>
        </div>
        {resolved.src && (
          <audio controls preload="metadata" src={resolved.src} className="h-8 w-full" />
        )}
        <div className="flex items-center justify-between text-[10px] opacity-75">
          <span>{size}</span>
          <button type="button" onClick={triggerDownload} className="hover:underline cursor-pointer">
            Download
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="chat-attachment-document"
      onClick={(e) => e.stopPropagation()}
      className="mb-2 flex items-center gap-3 rounded-2xl border border-glass-edge bg-background/20 p-3 text-xs"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-foreground/15">
        <FileText className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{name}</p>
        <div className="mt-0.5 flex items-center gap-1.5 text-[10px] opacity-75">
          <span>{size}</span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            {resolved.storageTarget === "google_drive" ? (
              <Cloud className="h-2.5 w-2.5" />
            ) : (
              <HardDrive className="h-2.5 w-2.5" />
            )}
            {storageLabel}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={triggerDownload}
          aria-label={`Download ${name}`}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-background/25 hover:bg-background/40"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
        {resolved.webViewLink && (
          <a
            href={resolved.webViewLink}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${name} in Drive`}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-background/25 hover:bg-background/40"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}
