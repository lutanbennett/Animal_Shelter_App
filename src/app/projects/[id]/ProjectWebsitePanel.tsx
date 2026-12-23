"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Circle } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { TextApprovalButtons } from "@/components/TextApprovalButtons";
import { approveProjectPhotos } from "@/app/photos/approve/actions";
import { setProjectFolderPublic } from "../actions";

type Props = {
  folderId: string;
  published: boolean;
  /** The chosen cover photo is approved. */
  hasCover: boolean;
  /** Attachment ids of photos still waiting for approval. */
  waitingPhotoIds: string[];
  /** project_folders.text_approval. */
  textState: string | null;
  /** Each control is drawn only when its own action's activity allows it (projects.folders read is the page's own gate). */
  canApprovePhotos: boolean; // photos.approve, asked by approveProjectPhotos
  canApproveText: boolean; // text.approve, asked by setTextApproval
  canPublish: boolean; // projects.publish, asked by setProjectFolderPublic
};

/** One panel: what is done and what is outstanding before the project is visible on the public site. */
export function ProjectWebsitePanel(p: Props) {
  const { canApprovePhotos, canApproveText, canPublish } = p;
  const { t } = useI18n();
  const w = t.projects.website;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const call = useWriteCall();
  const [error, setError] = useState<string | null>(null);

  const photosDone = p.waitingPhotoIds.length === 0;
  const wordsDone = p.textState === "public_ok";
  const outstanding = [!p.hasCover, !photosDone, !wordsDone, !p.published].filter(Boolean).length;

  function run(fn: (requestId: string) => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    startTransition(async () => {
      const r = await call(fn);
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
        {row(p.hasCover, w.cover, !p.hasCover ? <span className="text-sm text-muted">{w.coverHow}</span> : undefined)}
        {row(
          photosDone,
          photosDone ? w.photosDone : w.photosWaiting(p.waitingPhotoIds.length),
          !photosDone ? (
            canApprovePhotos ? (
              <button type="button" disabled={pending} className={btn} onClick={() => run((id) => approveProjectPhotos(p.waitingPhotoIds, id))}>{w.approvePhotos}</button>
            ) : <span className="text-sm text-muted">{w.needsApprover}</span>
          ) : undefined,
        )}
        {row(
          wordsDone,
          wordsDone ? w.wordsDone : p.textState === "private_only" ? w.wordsPrivate : w.wordsWaiting,
          !wordsDone ? (canApproveText ? <TextApprovalButtons kind="project" id={p.folderId} state={p.textState} /> : <span className="text-sm text-muted">{w.needsApprover}</span>) : undefined,
        )}
        {row(
          p.published,
          p.published ? w.published : w.notPublished,
          canPublish ? (
            <button type="button" disabled={pending} className={btn} onClick={() => run((id) => setProjectFolderPublic(p.folderId, !p.published, id))}>
              {p.published ? w.unpublish : w.publish}
            </button>
          ) : undefined,
        )}
      </ul>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}
