"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import { TextApprovalButtons } from "@/components/TextApprovalButtons";
import { approvePhotos } from "@/app/photos/approve/actions";

type Props = {
  updateId: string;
  /** adoption_updates.share_publicly, set by the tick in the form below. */
  shared: boolean;
  /** Attachment ids of this update's photos still waiting for approval. */
  waitingPhotoIds: string[];
  /** adoption_updates.text_approval. */
  textState: string | null;
  /** Each control is drawn only when its own action's activity allows it (resident.adoption_news is the page's own gate). */
  canApprovePhotos: boolean; // photos.approve, asked by approvePhotos
  canApproveText: boolean; // text.approve, asked by setTextApproval
};

/**
 * One status line and the button for what is waiting: photos first, then the words. Sharing is the tick in the form below.
 */
export function AdoptionUpdateWebsitePanel(p: Props) {
  const { t } = useI18n();
  const w = t.adoptionUpdates.website;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const call = useWriteCall();
  const [error, setError] = useState<string | null>(null);

  const photosWaiting = p.waitingPhotoIds.length > 0;
  const wordsWaiting = p.textState === null || p.textState === undefined;
  const line = !p.shared || p.textState === "private_only" ? w.notShared : photosWaiting || wordsWaiting ? w.waiting : w.live;

  function approve() {
    setError(null);
    startTransition(async () => {
      const r = await call((id) => approvePhotos(p.waitingPhotoIds, id));
      if (!r.ok) return setError(r.error);
      router.refresh();
    });
  }

  return (
    <section aria-label={w.heading} className="flex max-w-3xl flex-col gap-2 rounded border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p data-testid="website-readiness" className="text-sm font-medium text-foreground">
          {line}
          {photosWaiting && <span className="font-normal text-muted"> · {w.photosWaiting(p.waitingPhotoIds.length)}</span>}
        </p>
        {photosWaiting && p.canApprovePhotos ? (
          <button type="button" disabled={pending} className="min-h-11 rounded bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-60" onClick={approve}>
            {w.approvePhotos}
          </button>
        ) : !photosWaiting && wordsWaiting && p.canApproveText ? (
          <TextApprovalButtons kind="adoption_update" id={p.updateId} state={p.textState} />
        ) : null}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}
