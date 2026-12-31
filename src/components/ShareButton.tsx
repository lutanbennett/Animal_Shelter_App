"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Share2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * "Share" for a public page: the Web Share API where the browser has it
 * (phones — the LINE / Facebook / WhatsApp sheet), otherwise the link goes
 * to the clipboard. The URL is the page's own unless `path` is given, read on
 * the client so the button works on whatever host the visitor is on.
 */
export function ShareButton({
  title,
  text,
  variant = "app",
  className = "",
  path,
  origin,
}: {
  /** Share this path on `origin` instead of the page's own address; the browser's origin fills in if none. */
  path?: string;
  origin?: string | null;
  title: string;
  text?: string;
  /** "site": the public redesign's 44px outlined pill (docs/design/). */
  variant?: "app" | "site";
  className?: string;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  // Server-rendered as "Copy link" and corrected on hydration, without a
  // state update in an effect.
  const canShare = useSyncExternalStore(
    () => () => {},
    () => typeof navigator.share === "function",
    () => false,
  );

  async function share() {
    const url = path ? `${origin ?? window.location.origin}${path}` : window.location.href;
    if (canShare) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // Cancelled, or the share sheet refused — fall back to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t.share.copyPrompt, url);
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className={`inline-flex items-center gap-2 ${
        variant === "site"
          ? "h-11 rounded-full border border-site-line-strong/60 px-3.5 text-[15px] font-semibold text-site-ink hover:bg-site-sand"
          : "min-h-11 rounded border border-border px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-hover md:min-h-0 md:pointer-coarse:min-h-11"
      } ${className}`}
    >
      {copied ? (
        <Check className="h-4 w-4 text-success" aria-hidden />
      ) : (
        <Share2 className="h-4 w-4" aria-hidden />
      )}
      {copied ? t.share.copied : canShare || path ? t.share.share : t.share.copyLink}
    </button>
  );
}
