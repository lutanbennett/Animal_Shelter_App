"use client";

import { labelIn } from "@/lib/i18n/labels";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { TriangleAlert } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { placeName } from "@/lib/enclosures/names";
import type { EnclosureOption } from "@/lib/enclosures/options";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { capacityWarningLevel } from "./EnclosurePicker";

/**
 * "This enclosure is full — move anyway?" Shown before a move into an
 * enclosure that is at, over, or nearing capacity. It only warns; the move
 * is still allowed on confirm, because the person on the ground knows
 * whether the residents can share.
 */
export function CapacityWarningDialog({
  enclosure,
  pending = false,
  onCancel,
  onConfirm,
  copy,
}: {
  /** The enclosure being moved into; null hides the dialog. */
  enclosure: EnclosureOption | null;
  pending?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  /**
   * The sentences, for a placement that isn't a move (intake). The titles
   * and the thresholds stay the same everywhere.
   */
  copy?: Pick<Dictionary["residents"]["move"]["warning"], "body" | "question" | "confirm">;
}) {
  const { t, locale } = useI18n();
  const w = { ...t.residents.move.warning, ...copy };

  useEffect(() => {
    if (!enclosure) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [enclosure, onCancel]);

  if (!enclosure || typeof document === "undefined") return null;
  const level = capacityWarningLevel(enclosure);
  if (!level) return null;
  const capacity = enclosure.capacity ?? 0;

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
        aria-labelledby="capacity-warning-title"
        aria-describedby="capacity-warning-body"
        className="flex w-full max-w-md flex-col gap-4 rounded border border-border bg-surface p-5 shadow-xl"
      >
        <div className="flex items-start gap-3">
          <span
            className={`mt-0.5 rounded-full p-2 ${
              level === "over"
                ? "bg-warning/15 text-warning"
                : "bg-primary/15 text-primary"
            }`}
          >
            <TriangleAlert aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="flex flex-col gap-2">
            <h2
              id="capacity-warning-title"
              className="text-lg font-semibold text-foreground"
            >
              {w.title[level]}
            </h2>
            <p id="capacity-warning-body" className="text-sm text-muted">
              {w.body(
                placeName(locale, enclosure.name, labelIn(enclosure.labels, "name", locale)),
                t.enclosures.occupancy(enclosure.residentCount, capacity),
                t.enclosures.occupancy(enclosure.residentCount + 1, capacity),
              )}
            </p>
            <p className="text-sm text-muted">{w.question}</p>
          </div>
        </div>
        <div className="flex justify-end gap-3">
          <ActionButton icon={ACTION_ICONS.clear} onClick={onCancel} disabled={pending}>
            {t.common.cancel}
          </ActionButton>
          <ActionButton
            icon={ACTION_ICONS.approve}
            variant="primary"
            onClick={onConfirm}
            disabled={pending}
            autoFocus
          >
            {pending ? t.common.saving : w.confirm}
          </ActionButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
