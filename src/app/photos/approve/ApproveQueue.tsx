"use client";

import { useState, useTransition } from "react";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { Check, EyeOff, Repeat, Trash2, X } from "lucide-react";
import { ActionButton } from "@/components/ActionButton";
import { useConfirm } from "@/components/ConfirmProvider";
import { formatDate } from "@/lib/format";
import { driveImageUrl, videoUrl } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import type { WaitingPhoto } from "@/lib/photos/approval";
import { ResidentPicker } from "@/app/medical/ResidentPicker";
import type { PickableResident } from "@/lib/medical/residents";
import { approvePhotos, markPhotosPrivateOnly, removeWaitingPhoto } from "./actions";
import { reassignWaitingPhoto } from "./pending-actions";

/**
 * The Photos to approve list: each photo large enough to judge, the resident named beside it, Approve as the easy
 * path and Remove as the considered one. Approving several at once is only ever on photos ticked one by one:
 * there is no "select all" and no button that takes the page.
 */
export function ApproveQueue({
  photos,
  canRemove,
  canReassign,
  residents,
  loadError,
  othersWaiting,
}: {
  photos: WaitingPhoto[];
  canRemove: boolean;
  /** Fix a photo the volunteer tagged to the wrong resident, before approving. */
  canReassign: boolean;
  residents: PickableResident[];
  loadError: string | null;
  /** Photos waiting to be named (tagged to an enclosure, or with no place) are above this list, so "nothing is waiting" would be untrue. */
  othersWaiting: boolean;
}) {
  const { t, locale } = useI18n();
  const q = t.photoApproval;
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  // One per action: an id kept from an unknown save and sent to another action is refused by claim_write_request().
  const saveApprove = useWriteCall();
  const saveReassign = useWriteCall();
  const saveRemove = useWriteCall();
  const savePrivate = useWriteCall();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [changing, setChanging] = useState<string | null>(null);
  const [changeQuery, setChangeQuery] = useState("");

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function approve(ids: string[], confirmFirst: boolean) {
    // Ask first, transition after: a confirm awaited inside startTransition never lets the dialog commit.
    if (confirmFirst) {
      const names = photos.filter((p) => ids.includes(p.id)).map((p) => p.residentName);
      const ok = await confirm({ destructive: false,
        title: q.bulkConfirmTitle(ids.length),
        body: q.bulkConfirmBody(names.join(", ")),
        confirmLabel: q.approveN(ids.length),
      });
      if (!ok) return;
    }
    // The warning is conditional (Lutan, 2026-10-26): only for an animal already on the website, never on every approval.
    const publicNames = [...new Set(photos.filter((p) => ids.includes(p.id) && p.residentPublic).map((p) => p.residentName))];
    if (publicNames.length > 0) {
      const ok = await confirm({ destructive: false,
        title: q.publicWarnTitle,
        body: q.publicWarnBody(publicNames.join(", ")),
        confirmLabel: q.approve,
      });
      if (!ok) return;
    }
    startTransition(async () => {
      setMessage(null);
      const result = await saveApprove((requestId) => approvePhotos(ids, requestId));
      if (result.ok) {
        setSelected(new Set());
        setMessage({ ok: true, text: [q.approved(result.approved), result.driveWarning].filter(Boolean).join(" ") });
        router.refresh();
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  }

  function markPrivate(photo: WaitingPhoto) {
    startTransition(async () => {
      setMessage(null);
      const result = await savePrivate((requestId) => markPhotosPrivateOnly([photo.id], "resident", requestId));
      if (result.ok) {
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(photo.id);
          return next;
        });
        setMessage({ ok: true, text: q.privateOnlyDone(result.marked) });
        router.refresh();
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  }

  function reassign(photo: WaitingPhoto, to: PickableResident) {
    startTransition(async () => {
      setMessage(null);
      const result = await saveReassign((requestId) => reassignWaitingPhoto(photo.id, to.id, requestId));
      setChanging(null);
      setChangeQuery("");
      if (result.ok) {
        setMessage({ ok: true, text: result.driveWarning ?? q.pending.reassigned(to.name) });
        router.refresh();
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  }

  async function remove(photo: WaitingPhoto) {
    // Ask first, transition after: a confirm awaited inside startTransition never lets the dialog commit.
    const ok = await confirm({
      title: q.removeConfirmTitle,
      body: q.removeConfirmBody(photo.residentName),
      consequences: [q.removeConsequence],
      confirmLabel: q.removeConfirm,
    });
    if (!ok) return;
    startTransition(async () => {
      setMessage(null);
      const result = await saveRemove((requestId) => removeWaitingPhoto(photo.id, requestId));
      if (result.ok) {
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(photo.id);
          return next;
        });
        setMessage({ ok: true, text: result.driveWarning ?? q.removed });
        router.refresh();
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  }

  if (photos.length === 0 && othersWaiting) {
    return message ? <p role="status" className={`rounded border px-3 py-2 text-sm ${message.ok ? "border-success/40 text-success" : "border-danger/40 text-danger"}`}>{message.text}</p> : null;
  }

  if (photos.length === 0) {
    return (
      <section className="rounded-lg border border-border bg-surface p-4">
        <p className="text-base text-muted">{q.empty}</p>
        {message && <p className="mt-2 text-sm text-success">{message.text}</p>}
      </section>
    );
  }

  const chosen = photos.filter((p) => selected.has(p.id)).map((p) => p.id);

  return (
    <div className="flex flex-col gap-4">
      {message && (
        <p role="status" className={`rounded border px-3 py-2 text-sm ${message.ok ? "border-success/40 text-success" : "border-danger/40 text-danger"}`}>
          {message.text}
        </p>
      )}
      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {photos.map((photo) => (
          <li key={photo.id} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3">
            {/* The original at 800 px: big enough to judge who is in it, and what else is in the picture. */}
            {photo.isVideo ? (
              <video
                src={videoUrl(photo.driveFileId)}
                poster={driveImageUrl(photo.driveFileId, 400)}
                controls
                playsInline
                preload="metadata"
                aria-label={q.photoAlt(photo.residentName)}
                className="max-h-[70vh] w-full rounded bg-black"
              />
            ) : (
              <img
                src={driveImageUrl(photo.driveFileId, 400)}
                alt={q.photoAlt(photo.residentName)}
                className="max-h-[70vh] min-h-64 w-full rounded bg-background object-contain"
                loading="lazy"
              />
            )}
            <div className="flex flex-col gap-1">
              <Link href={`/residents/${photo.residentId}`} className="text-lg font-semibold text-foreground underline-offset-2 hover:underline">
                {photo.residentName}
              </Link>
              <p className="text-sm text-muted">{photo.residentCode}</p>
              <p className="text-sm text-muted">{q.addedBy(photo.addedBy, formatDate(photo.uploadedAt, locale))}</p>
            </div>
            <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={selected.has(photo.id)}
                onChange={() => toggle(photo.id)}
                disabled={pending}
              />
              {q.selectToApprove}
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <ActionButton icon={Check} variant="primary" disabled={pending} onClick={() => approve([photo.id], false)}>
                {q.approve}
              </ActionButton>
              <ActionButton icon={EyeOff} disabled={pending} onClick={() => markPrivate(photo)}>
                {q.privateOnly}
              </ActionButton>
              {canReassign && (
                <ActionButton
                  icon={Repeat}
                  compact
                  disabled={pending}
                  onClick={() => {
                    setChangeQuery("");
                    setChanging(changing === photo.id ? null : photo.id);
                  }}
                >
                  {changing === photo.id ? q.pending.cancelChange : q.pending.changeResident}
                </ActionButton>
              )}
              {canRemove && (
                <ActionButton icon={Trash2} variant="danger" compact disabled={pending} onClick={() => remove(photo)}>
                  {q.remove}
                </ActionButton>
              )}
            </div>
            {canReassign && changing === photo.id && (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-muted">{q.pending.changeHelp(photo.residentName)}</p>
                <ResidentPicker
                  t={t}
                  locale={locale}
                  base="/photos/approve"
                  residents={residents.filter((r) => r.id !== photo.residentId)}
                  query={changeQuery}
                  error={loadError}
                  onPick={(r) => reassign(photo, r)}
                  onQueryChange={setChangeQuery}
                />
              </div>
            )}
          </li>
        ))}
      </ul>

      {chosen.length > 0 && (
        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-border bg-background p-3 md:mx-0 md:rounded-lg md:border">
          <ActionButton icon={Check} variant="primary" disabled={pending} onClick={() => approve(chosen, true)}>
            {q.approveN(chosen.length)}
          </ActionButton>
          <ActionButton icon={X} disabled={pending} onClick={() => setSelected(new Set())}>
            {q.clearSelection}
          </ActionButton>
        </div>
      )}
    </div>
  );
}
