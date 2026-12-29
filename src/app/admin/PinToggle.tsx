"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { setPin } from "./pins-actions";

/** Pin or unpin one card. `label` names it for the screen reader; `variant="remove"` is the word for a pin that no longer resolves. */
export function PinToggle({ cardKey, pinned, label, variant, compact }: { cardKey: string; pinned: boolean; label: string; variant?: "remove"; compact?: boolean }) {
  const { t } = useI18n();
  const p = t.admin.landing.pins;
  const save = useWriteCall();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={pending}
        aria-label={`${variant === "remove" ? p.remove : pinned ? p.unpin : p.pin}: ${label}`}
        className={`rounded border border-border px-2 py-1 text-sm text-foreground hover:bg-surface-hover disabled:opacity-60 ${compact ? "lg:border-0 lg:px-1 lg:py-0 lg:text-xs lg:text-muted" : ""}`}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await save((id) => setPin(id, cardKey, !pinned));
            if (r.ok) router.refresh();
            else setError(("error" in r && r.error) || p.failed);
          })
        }
      >
        {variant === "remove" ? p.remove : pinned ? p.unpin : p.pin}
      </button>
      {error ? <span role="alert" className="text-sm text-danger">{error}</span> : null}
    </span>
  );
}
