"use client";

import { useState, useTransition } from "react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { tryHeldFilesAgain } from "./actions";

/** "Try again now": runs the filing pass for this shelter now instead of waiting for the timer, and says what happened. */
export function TryAgainButton() {
  const { t } = useI18n();
  const save = useWriteCall();
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-1">
      <ActionButton
        icon={ACTION_ICONS.refresh}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await save((id) => tryHeldFilesAgain(id));
            setNote(r.ok ? ((r as { message?: string }).message ?? null) : (r.error ?? null));
          })
        }
      >
        {t.admin.heldFiles.tryAgain}
      </ActionButton>
      {note && <p role="status" className="text-sm text-foreground">{note}</p>}
    </div>
  );
}
