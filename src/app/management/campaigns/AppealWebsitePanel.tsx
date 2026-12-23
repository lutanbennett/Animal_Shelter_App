"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { TextApprovalButtons } from "@/components/TextApprovalButtons";
import { approvePhotos } from "@/app/photos/approve/actions";
import { moveAppeal } from "./actions";

type Props = {
  appealId: string;
  /** appeals.status: draft, live, funded or closed. */
  status: string;
  published: boolean;
  /** The appeal has words to show (publishBlocker is null). */
  hasStory: boolean;
  /** Photos chosen for the appeal. */
  chosenCount: number;
  /** Attachment ids of chosen photos not yet approved. */
  waitingPhotoIds: string[];
  /** appeals.text_approval. */
  textState: string | null;
  /** Each control is drawn only when its own action's activity allows it (appeal.run is the page's own gate). */
  canApprovePhotos: boolean; // photos.approve, asked by approvePhotos
  canApproveText: boolean; // text.approve, asked by setTextApproval
};

/** One panel: what is done and what is outstanding before the campaign is visible on the public site. */
export function AppealWebsitePanel(p: Props) {
  const { t } = useI18n();
  const w = t.appealsAdmin.website;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const photosCall = useWriteCall();
  const moveCall = useWriteCall();
  const [error, setError] = useState<string | null>(null);

  const photosDone = p.waitingPhotoIds.length === 0;
  const wordsDone = p.textState === "public_ok";
  const closed = p.status === "closed";
  const outstanding = [!p.hasStory, !photosDone, !wordsDone, !p.published].filter(Boolean).length;

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    startTransition(async () => {
      const r = await fn();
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
      <p data-testid="website-readiness" className="text-sm text-foreground">{p.published ? w.live : outstanding === 0 ? w.ready : w.left(outstanding)}</p>
      <ul className="divide-y divide-border">
        {row(p.hasStory, p.hasStory ? w.storyDone : w.storyMissing)}
        {row(
          photosDone,
          p.chosenCount === 0 ? w.noPhotos : photosDone ? w.photosDone : w.photosWaiting(p.waitingPhotoIds.length),
          !photosDone ? (
            p.canApprovePhotos ? (
              <button type="button" disabled={pending} className={btn} onClick={() => run(() => photosCall((id) => approvePhotos(p.waitingPhotoIds, id)))}>{w.approvePhotos}</button>
            ) : <span className="text-sm text-muted">{w.needsApprover}</span>
          ) : undefined,
        )}
        {row(
          wordsDone,
          wordsDone ? w.wordsDone : p.textState === "private_only" ? w.wordsPrivate : w.wordsWaiting,
          !wordsDone ? (p.canApproveText ? <TextApprovalButtons kind="appeal" id={p.appealId} state={p.textState} /> : <span className="text-sm text-muted">{w.needsApprover}</span>) : undefined,
        )}
        {row(
          p.published,
          p.published ? w.published : w.notPublished,
          closed ? <span className="text-sm text-muted">{w.closed}</span> : (
            <button
              type="button"
              disabled={pending || (!p.published && !p.hasStory)}
              onClick={() => run(() => moveCall((id) => moveAppeal(p.appealId, p.published ? "unpublish" : "publish", id)))}
              className={btn}
            >
              {p.published ? t.appealsAdmin.publish.unpublish : t.appealsAdmin.publish.publish}
            </button>
          ),
        )}
      </ul>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}
