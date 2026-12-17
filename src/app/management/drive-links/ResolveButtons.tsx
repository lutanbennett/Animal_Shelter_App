"use client";

import { useState, useTransition } from "react";
import { Link2, Unlink } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { removeDeadLink, repointDeadLink } from "./actions";

/** Repoint and Remove for one dead link. The page draws these only where the login may edit files.dead_links. */
export function ResolveButtons({ deadId }: { deadId: string }) {
  const { t } = useI18n();
  const x = t.driveLinks;
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState("");
  async function remove() {
    if (!(await confirm({ body: x.removeConfirm, confirmLabel: x.remove }))) return;
    setError(null);
    start(async () => {
      const result = await removeDeadLink(deadId);
      if (!result.ok) setError(result.error);
    });
  }
  function repoint(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const result = await repointDeadLink(deadId, link);
      if (!result.ok) setError(result.error);
    });
  }
  return (
    <div className="mt-2 flex flex-col items-start gap-2">
      <div className="flex flex-wrap gap-2">
        <ActionButton icon={Link2} disabled={pending} onClick={() => setOpen(!open)}>
          {x.repoint}
        </ActionButton>
        <ActionButton icon={Unlink} variant="danger" disabled={pending} onClick={remove}>
          {x.remove}
        </ActionButton>
      </div>
      {open && (
        <form onSubmit={repoint} className="flex w-full flex-col items-start gap-2">
          <label className="flex w-full flex-col gap-1">
            <span>{x.pasteLink}</span>
            <input value={link} onChange={(e) => setLink(e.target.value)} required className="min-h-11 w-full rounded border border-border bg-background px-3" />
          </label>
          <ActionButton icon={Link2} type="submit" disabled={pending}>
            {x.repointSave}
          </ActionButton>
        </form>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
