"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { TriangleAlert, type LucideIcon } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * "Are you sure?" for an action that can't be taken back.
 *
 * Sibling of CapacityWarningDialog, which warns about a move that is still
 * ordinary work; this one is for the irreversible kind, so it spells out
 * what will happen in a list rather than a sentence and defaults to the
 * danger tone with the cancel button focused.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  consequences = [],
  confirmLabel,
  pendingLabel,
  pending = false,
  icon: Icon = TriangleAlert,
  destructive = true,
  tone = "danger",
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  body?: string;
  /** Bullet list of what confirming will do. */
  consequences?: string[];
  confirmLabel: string;
  pendingLabel?: string;
  pending?: boolean;
  icon?: LucideIcon;
  /** The action deletes or removes something: its button shows a bin. Otherwise it shows the window's own icon (#pgfx2 t19). */
  destructive?: boolean;
  /** "primary" for an action that is serious but nothing has gone wrong (a death): no red (#pgfx2 t20). */
  tone?: "danger" | "primary";
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  const { t } = useI18n();
  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby={body ? "confirm-dialog-body" : undefined}
        className="flex w-full max-w-md flex-col gap-4 rounded border border-border bg-surface p-5 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span className={`mt-0.5 rounded-full p-2 ${tone === "danger" ? "bg-danger/15 text-danger" : "bg-primary/15 text-primary"}`}>
            <Icon aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="flex flex-col gap-2">
            <h2
              id="confirm-dialog-title"
              className="text-lg font-semibold text-foreground"
            >
              {title}
            </h2>
            {body && (
              <p id="confirm-dialog-body" className="text-sm text-muted">
                {body}
              </p>
            )}
            {consequences.length > 0 && (
              <ul className="ml-4 list-disc text-sm text-muted">
                {consequences.map((consequence) => (
                  <li key={consequence}>{consequence}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {/* On a phone the two buttons stack full width with the action on top (#pgfx2 t18). */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end [&>button]:w-full sm:[&>button]:w-auto">
          <ActionButton icon={ACTION_ICONS.clear} onClick={onCancel} disabled={pending} autoFocus>
            {t.common.cancel}
          </ActionButton>
          <ActionButton icon={destructive ? ACTION_ICONS.delete : Icon} variant={tone} onClick={onConfirm} disabled={pending}>
            {pending ? (pendingLabel ?? t.common.saving) : confirmLabel}
          </ActionButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
