"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { TextApprovalButtons } from "@/components/TextApprovalButtons";
import { approvePhotos } from "@/app/photos/approve/actions";

type Props = {
  residentId: string;
  /** residents.is_public_visible, set by the Ready for adoption tick in the form below. */
  listed: boolean;
  /** Attachment ids of photos still waiting for approval (the same ones the approval queue lists). */
  waitingPhotoIds: string[];
  /** residents.text_approval. */
  textState: string | null;
  /** Each control is drawn only when its own action's activity allows it (resident.record is the page's own gate). */
  canApprovePhotos: boolean; // photos.approve, asked by approvePhotos
  canApproveText: boolean; // text.approve, asked by setTextApproval
  /** For a page that already has its own website box (the fundraiser). */
  heading?: string;
  notListedHow?: string;
};

/**
 * One panel: what is done and what is outstanding before this resident shows on the public site. The listing itself is
 * the Ready for adoption tick in the form below, which this panel only reports: it offers no second way to change it.
 */
export function ResidentWebsitePanel(p: Props) {
  const { t } = useI18n();
  const w = t.residents.edit.website;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const call = useWriteCall();
  const [error, setError] = useState<string | null>(null);

  const photosDone = p.waitingPhotoIds.length === 0;
  const wordsDone = p.textState === "public_ok";
  const outstanding = [!photosDone, !wordsDone, !p.listed].filter(Boolean).length;

  function approve() {
    setError(null);
    startTransition(async () => {
      const r = await call((id) => approvePhotos(p.waitingPhotoIds, id));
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
    <section aria-label={p.heading ?? w.heading} className="flex max-w-3xl flex-col gap-2 rounded border border-border bg-surface p-4">
      <h2 className="text-base font-semibold text-foreground">{p.heading ?? w.heading}</h2>
      <p data-testid="website-readiness" className="text-sm text-foreground">{p.listed && outstanding === 0 ? w.live : outstanding === 0 ? w.ready : w.left(outstanding)}</p>
      <ul className="divide-y divide-border">
        {row(
          photosDone,
          photosDone ? w.photosDone : w.photosWaiting(p.waitingPhotoIds.length),
          !photosDone ? (
            p.canApprovePhotos ? (
              <button type="button" disabled={pending} className={btn} onClick={approve}>{w.approvePhotos}</button>
            ) : <span className="text-sm text-muted">{w.needsApprover}</span>
          ) : undefined,
        )}
        {row(
          wordsDone,
          wordsDone ? w.wordsDone : p.textState === "private_only" ? w.wordsPrivate : w.wordsWaiting,
          !wordsDone ? (p.canApproveText ? <TextApprovalButtons kind="resident" id={p.residentId} state={p.textState} /> : <span className="text-sm text-muted">{w.needsApprover}</span>) : undefined,
        )}
        {row(p.listed, p.listed ? w.listed : w.notListed, !p.listed ? <span className="text-sm text-muted">{p.notListedHow ?? w.listedHow}</span> : undefined)}
      </ul>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}
