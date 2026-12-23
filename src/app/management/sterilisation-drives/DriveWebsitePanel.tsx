"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { TextApprovalButtons } from "@/components/TextApprovalButtons";
import { setDriveOpen } from "./actions";

type Props = {
  driveId: string;
  /** desexing_drives.status: draft, open or cancelled. */
  status: string;
  /** desexing_drives.text_approval. */
  textState: string | null;
  /** Each control is drawn only when its own action's activity allows it (website.content is the page's own gate). */
  canApproveText: boolean; // text.approve, asked by setTextApproval
};

/** One panel: what is outstanding before the drive is visible on the public site. A drive has no photos. */
export function DriveWebsitePanel(p: Props) {
  const { t } = useI18n();
  const w = t.desexingAdmin.website;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const call = useWriteCall();
  const [error, setError] = useState<string | null>(null);

  const open = p.status === "open";
  const cancelled = p.status === "cancelled";
  const wordsDone = p.textState === "public_ok";
  const outstanding = [!wordsDone, !open].filter(Boolean).length;

  function toggle() {
    setError(null);
    startTransition(async () => {
      const r = await call((id) => setDriveOpen(p.driveId, !open, id));
      if (!r.ok) return setError(r.error);
      router.refresh();
    });
  }

  const row = (done: boolean, label: string, extra?: React.ReactNode) => (
    <li className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between">
      <span className="flex items-center gap-2 text-sm text-foreground">
        {done ? <Check aria-hidden className="size-4 text-success" /> : <Circle aria-hidden className="size-4 text-muted" />}
        <span><span className="sr-only">{done ? w.done : w.todo}: </span>{label}</span>
      </span>
      {extra}
    </li>
  );
  const btn = "min-h-11 self-start rounded bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60";

  return (
    <section aria-label={w.heading} className="flex max-w-3xl flex-col gap-2 rounded border border-border bg-surface p-4">
      <h2 className="text-base font-semibold text-foreground">{w.heading}</h2>
      <p data-testid="website-readiness" className="text-sm text-foreground">{open ? w.live : outstanding === 0 ? w.ready : w.left(outstanding)}</p>
      {cancelled && <p className="text-sm text-muted">{w.cancelled}</p>}
      <ul className="divide-y divide-border">
        {row(
          wordsDone,
          wordsDone ? w.wordsDone : p.textState === "private_only" ? w.wordsPrivate : w.wordsWaiting,
          !wordsDone ? (p.canApproveText ? <TextApprovalButtons kind="drive" id={p.driveId} state={p.textState} /> : <span className="text-sm text-muted">{w.needsApprover}</span>) : undefined,
        )}
        {row(
          open,
          open ? w.published : w.notPublished,
          <button type="button" disabled={pending || cancelled} onClick={toggle} className={btn}>
            {open ? w.close : w.open}
          </button>,
        )}
      </ul>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}
