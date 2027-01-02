"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2, EyeOff } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { formatDate } from "@/lib/format";
import { driveImageUrl, videoUrl } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import type { WaitingOriginMedia } from "@/lib/photos/approval";
import { approveOriginMedia, removeWaitingOriginMedia, markPhotosPrivateOnly } from "./actions";

/**
 * Photos and videos filed on an origin, waiting (0674). One at a time on purpose: an approved one goes on the website page of every
 * listed animal from that origin. Both actions ask photos.approve; the buttons are drawn only when `canApprove` (that same activity)
 * is true, and it defaults to false so a caller that forgets offers nothing.
 */
export function OriginMediaQueue({ media, total, canApprove = false }: { media: WaitingOriginMedia[]; /** All waiting, not only this page. */ total: number; canApprove?: boolean }) {
  const { t, locale } = useI18n();
  const q = t.photoApproval;
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // One per action: an id kept from an unknown save must never reach another action.
  const approveCall = useWriteCall();
  const removeCall = useWriteCall();
  const privateCall = useWriteCall();

  function markPrivate(id: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await privateCall((requestId) => markPhotosPrivateOnly([id], "group_origin", requestId));
      setMessage(result.ok ? { ok: true, text: q.privateOnlyDone(result.marked) } : { ok: false, text: result.error });
      router.refresh();
    });
  }

  if (media.length === 0) return null;

  function approve(id: string) {
    setMessage(null);
    startTransition(async () => {
      const result = await approveCall((requestId) => approveOriginMedia([id], requestId));
      setMessage(result.ok ? { ok: true, text: q.approved(result.approved) } : { ok: false, text: result.error });
      router.refresh();
    });
  }

  async function remove(photo: WaitingOriginMedia) {
    const yes = await confirm({
      title: q.removeConfirmTitle,
      body: q.origins.removeBody(photo.originName ?? q.origins.anOrigin),
      consequences: [q.removeConsequence],
      confirmLabel: q.removeConfirm,
    });
    if (!yes) return;
    setMessage(null);
    startTransition(async () => {
      const result = await removeCall((requestId) => removeWaitingOriginMedia(photo.id, requestId));
      setMessage(result.ok ? { ok: true, text: result.driveWarning ?? q.removed } : { ok: false, text: result.error });
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold text-foreground">{q.origins.heading(total)}</h2>
      <p className="text-sm text-muted">{q.origins.intro}</p>
      {message && (
        <p role="status" className={`rounded border px-3 py-2 text-sm ${message.ok ? "border-success/40 text-success" : "border-danger/40 text-danger"}`}>
          {message.text}
        </p>
      )}
      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {media.map((photo) => {
          const title = photo.originName ?? q.origins.anOrigin;
          return (
            <li key={photo.id} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3">
              {photo.isVideo ? (
                <video src={videoUrl(photo.driveFileId)} poster={driveImageUrl(photo.driveFileId, 400)} controls playsInline preload="none" className="max-h-[70vh] w-full rounded bg-black" />
              ) : (
                <img src={driveImageUrl(photo.driveFileId, 400)} alt={q.origins.photoAlt(title)} className="max-h-[70vh] min-h-64 w-full rounded bg-background object-contain" loading="lazy" />
              )}
              <div className="flex flex-col gap-1">
                <p className="text-lg font-semibold text-foreground" lang="und">{title}</p>
                <p className="text-sm text-muted">{q.addedBy(photo.addedBy, formatDate(photo.uploadedAt, locale))}</p>
              </div>
              {canApprove && (
              <div className="flex flex-wrap items-center gap-3">
                <ActionButton icon={Check} variant="primary" disabled={pending} onClick={() => approve(photo.id)}>
                  {q.approve}
                </ActionButton>
                <ActionButton icon={EyeOff} disabled={pending} onClick={() => markPrivate(photo.id)}>
                  {q.privateOnly}
                </ActionButton>
                <ActionButton icon={Trash2} disabled={pending} onClick={() => remove(photo)}>
                  {q.remove}
                </ActionButton>
              </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
