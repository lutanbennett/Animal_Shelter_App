"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Lightbulb, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * The "try something like" sentences, behind a small lightbulb (Lutan, 2026-12-29, #pgchk t125): a popup, so the typing box is
 * what the page shows. Picking one puts it in the box and closes. Escape closes only this popup, not the header's panel under it.
 */
export function AssistantSuggestions({ examples, onPick }: { examples: string[]; onPick: (text: string) => void }) {
  const { t } = useI18n();
  const a = t.assistant;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-primary hover:underline"
      >
        <Lightbulb aria-hidden="true" className="h-4 w-4" />
        {a.suggestions}
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div role="dialog" aria-modal="true" aria-label={a.tryTitle} className="flex max-h-full w-full max-w-md flex-col gap-2 overflow-y-auto rounded-lg border border-border bg-surface p-4 shadow-xl">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold text-foreground">{a.tryTitle}</h2>
                <button type="button" onClick={() => setOpen(false)} aria-label={t.common.close} title={t.common.close} autoFocus className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded text-muted hover:bg-surface-hover hover:text-foreground">
                  <X aria-hidden="true" className="h-5 w-5" />
                </button>
              </div>
              <ul className="flex flex-col">
                {examples.map((example) => (
                  <li key={example}>
                    <button
                      type="button"
                      onClick={() => {
                        onPick(example);
                        setOpen(false);
                      }}
                      className="flex min-h-11 w-full items-center text-left text-sm text-primary hover:underline"
                    >
                      “{example}”
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
