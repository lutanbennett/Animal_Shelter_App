"use client";

import { useState, useTransition } from "react";
import { ActionButton } from "@/components/ActionButton";
import { ACTION_ICONS } from "@/components/hub-icons";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { setOriginArchived } from "../actions";

/** Archive or restore one origin. Drawn only when the login holds reference.origins Edit, the activity the action asks. */
export function ArchiveButton({ id, archived }: { id: string; archived: boolean }) {
  const { t } = useI18n();
  const o = t.admin.origins;
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1">
      <div>
        <ActionButton
          type="button"
          variant="secondary"
          icon={archived ? ACTION_ICONS.restore : ACTION_ICONS.archive}
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await setOriginArchived(id, !archived, crypto.randomUUID());
              setError(r.ok ? null : r.error);
            })
          }
        >
          {archived ? o.restore : o.archive}
        </ActionButton>
      </div>
      {!archived && <p className="text-xs text-muted">{o.archiveHint}</p>}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
