"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { TextApprovalButtons } from "@/components/TextApprovalButtons";
import { approveEventPhotos } from "@/app/photos/approve/actions";
import { setEventPublished } from "./actions";

type Props = {
  eventId: string;
  published: boolean;
  cancelled: boolean;
  /** hasEventEnded: taking a finished event off asks first. */
  ended: boolean;
  /** An approved cover photo exists. */
  hasCover: boolean;
  /** Attachment ids of photos still waiting for approval. */
  waitingPhotoIds: string[];
  /** fundraising_events.text_approval. */
  textState: string | null;
  /** Each control is drawn only when its own action's activity allows it (events.run is the page's own gate). */
  canApprovePhotos: boolean; // photos.approve, asked by approveEventPhotos
  canApproveText: boolean; // text.approve, asked by setTextApproval
};

/** One panel: what is done and what is still outstanding before the event is visible on the public site. */
export function EventWebsitePanel(p: Props) {
  const { canApprovePhotos, canApproveText } = p;
  const { t } = useI18n();
  const w = t.eventsAdmin.website;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const call = useWriteCall();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const photosDone = p.waitingPhotoIds.length === 0;
  const wordsDone = p.textState === "public_ok";
  const outstanding = [!p.hasCover, !photosDone, !wordsDone, !p.published].filter(Boolean).length;

  function run(fn: (requestId: string) => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    startTransition(async () => {
      const r = await call(fn);
      setConfirming(false);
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

  const togglePublished = () => run((id) => setEventPublished(p.eventId, !p.published, id));

  const btn = "min-h-11 self-start rounded bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60";

  return (
    <section aria-label={w.heading} className="flex max-w-3xl flex-col gap-2 rounded border border-border bg-surface p-4">
      <h2 className="text-base font-semibold text-foreground">{w.heading}</h2>
      <p data-testid="website-readiness" className="text-sm text-foreground">{p.published ? w.live : outstanding === 0 ? w.ready : w.left(outstanding)}</p>
      {p.cancelled && <p className="text-sm text-muted">{t.eventsAdmin.publish.cancelled}</p>}
      <ul className="divide-y divide-border">
        {row(p.hasCover, w.cover, !p.hasCover ? <a href="#event-gallery" className="text-sm text-primary underline">{w.coverHow}</a> : undefined)}
        {row(
          photosDone,
          photosDone ? w.photosDone : w.photosWaiting(p.waitingPhotoIds.length),
          !photosDone ? (
            canApprovePhotos ? (
              <button type="button" disabled={pending} className={btn} onClick={() => run((id) => approveEventPhotos(p.waitingPhotoIds, id))}>{w.approvePhotos}</button>
            ) : <span className="text-sm text-muted">{w.needsApprover}</span>
          ) : undefined,
        )}
        {row(
          wordsDone,
          wordsDone ? w.wordsDone : p.textState === "private_only" ? w.wordsPrivate : w.wordsWaiting,
          !wordsDone ? (canApproveText ? <TextApprovalButtons kind="event" id={p.eventId} state={p.textState} /> : <span className="text-sm text-muted">{w.needsApprover}</span>) : undefined,
        )}
        {row(
          p.published,
          p.published ? w.published : w.notPublished,
          <button
            type="button"
            disabled={pending || (!p.published && p.cancelled)}
            onClick={() => (p.published && p.ended ? setConfirming(true) : togglePublished())}
            className={btn}
          >
            {p.published ? t.eventsAdmin.publish.unpublish : t.eventsAdmin.publish.publish}
          </button>,
        )}
      </ul>
      {p.published && <p className="text-sm text-muted">{w.staysOn}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <ConfirmDialog
        open={confirming}
        title={w.takeOffTitle}
        body={w.takeOffBody}
        confirmLabel={t.eventsAdmin.publish.unpublish}
        destructive={false}
        pendingLabel={t.eventsAdmin.publish.unpublish}
        pending={pending}
        onCancel={() => setConfirming(false)}
        onConfirm={togglePublished}
      />
    </section>
  );
}
