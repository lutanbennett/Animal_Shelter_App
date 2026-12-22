"use client";
import { intlTag } from "@/lib/format";

import { useState } from "react";
import { BadgeCheck, ImageOff, ShieldAlert } from "lucide-react";
import { driveImageUrl, videoUrl } from "@/lib/google/drive-client";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useWriteCall } from "@/lib/use-write-form";
import type { Locale } from "@/lib/i18n/locales";
import type { AdoptedResident, WaitingSubmission } from "@/lib/website-updates/inbox";
import { attachWebsiteUpdate, declineWebsiteUpdate } from "./actions";

/**
 * The list of website updates waiting to be read (#adupd). One card per submission: what was sent, who it looks like it
 * came from, the photos, then the two decisions -- attach it to an animal, or set it aside.
 *
 * Every control follows the login's cards. The publish tick box is drawn only for a login holding text.approve, because
 * the database refuses to name a public state without it; the note under it says so when photos.approve is missing, so
 * nobody is told the photos are live when they are in fact in the approval queue.
 */
export function WebsiteUpdateInbox({
  waiting,
  residents,
  locale,
  canSettle,
  canApproveText,
  canApprovePhotos,
  canFilePhotos,
}: {
  waiting: WaitingSubmission[];
  residents: AdoptedResident[];
  locale: Locale;
  canSettle: boolean;
  canApproveText: boolean;
  canApprovePhotos: boolean;
  canFilePhotos: boolean;
}) {
  const { t } = useI18n();
  const w = t.websiteUpdate.inbox;
  const [settled, setSettled] = useState<Record<string, "attached" | "declined">>({});
  const open = waiting.filter((s) => !settled[s.id]);

  if (open.length === 0) {
    return (
      <p role="status" className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
        {w.noneWaiting}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {open.map((submission) => (
        <SubmissionCard
          key={submission.id}
          submission={submission}
          residents={residents}
          locale={locale}
          canSettle={canSettle}
          canApproveText={canApproveText}
          canApprovePhotos={canApprovePhotos}
          canFilePhotos={canFilePhotos}
          onSettled={(how) => setSettled((prev) => ({ ...prev, [submission.id]: how }))}
        />
      ))}
    </ul>
  );
}

function SubmissionCard({
  submission,
  residents,
  locale,
  canSettle,
  canApproveText,
  canApprovePhotos,
  canFilePhotos,
  onSettled,
}: {
  submission: WaitingSubmission;
  residents: AdoptedResident[];
  locale: Locale;
  canSettle: boolean;
  canApproveText: boolean;
  canApprovePhotos: boolean;
  canFilePhotos: boolean;
  onSettled: (how: "attached" | "declined") => void;
}) {
  const { t } = useI18n();
  const w = t.websiteUpdate.inbox;
  const attach = useWriteCall();
  const decline = useWriteCall();
  const [residentId, setResidentId] = useState(submission.fromResident?.id ?? "");
  const [sharePublicly, setSharePublicly] = useState(false);
  const [publicStory, setPublicStory] = useState(submission.note);
  const [publicFirstName, setPublicFirstName] = useState(submission.senderName?.trim().split(/\s+/)[0] ?? "");
  const [busy, setBusy] = useState<"attach" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Filing a photo onto a resident publishes it, so the database asks photos.resident_publish (0152/0278). A login
  // without that card may still attach a TEXT-ONLY submission, which is why this is per card rather than per page.
  const blockedByPhotos = submission.files.length > 0 && !canFilePhotos;

  const sentOn = new Intl.DateTimeFormat(intlTag(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(submission.createdAt));

  async function doAttach() {
    setError(null);
    setBusy("attach");
    const result = await attach((requestId) =>
      attachWebsiteUpdate(
        submission.id,
        {
          residentId,
          sharePublicly,
          publicStory: sharePublicly ? publicStory : null,
          publicFirstName: sharePublicly ? publicFirstName : null,
        },
        requestId,
      ),
    );
    setBusy(null);
    if (!result.ok) {
      setError(result.error ?? t.common.somethingWentWrong("website-updates"));
      return;
    }
    onSettled("attached");
  }

  async function doDecline() {
    setError(null);
    setBusy("decline");
    const result = await decline((requestId) => declineWebsiteUpdate(submission.id, requestId));
    setBusy(null);
    if (!result.ok) {
      setError(result.error ?? t.common.somethingWentWrong("website-updates"));
      return;
    }
    onSettled("declined");
  }

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <p className="font-medium text-foreground">{w.aboutLine(submission.about)}</p>
          <p className="text-xs text-muted">{w.sentOn(sentOn)}</p>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
            submission.quarantined ? "bg-amber-100 text-amber-900" : "bg-muted/15 text-muted"
          }`}
        >
          {submission.quarantined ? <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> : null}
          {submission.quarantined ? w.quarantined : w.waiting}
        </span>
      </div>

      {submission.quarantined && (
        <p role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {w.quarantinedWhy}
        </p>
      )}

      {submission.note.trim() ? (
        <p className="whitespace-pre-wrap text-sm text-foreground">{submission.note}</p>
      ) : (
        <p className="text-sm italic text-muted">{submission.files.length > 0 ? w.noWordsPhotosOnly : w.noWordsNoPhotos}</p>
      )}

      <ul className="flex flex-col gap-1 text-xs text-muted">
        <li>{w.fromLine(submission.senderName?.trim() || w.noName)}</li>
        <li>{submission.senderEmail || w.noEmail}</li>
        {submission.matchedContact && <li>{w.matched(submission.matchedContact.name || submission.matchedContact.id)}</li>}
        {submission.fromResident && <li>{w.pressedOn(submission.fromResident.name)}</li>}
      </ul>

      {submission.files.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted">{w.photos(submission.files.length)}</p>
          <div className="flex flex-wrap gap-2">
            {submission.files.map((file) => (
              file.mimeType.startsWith("video/") ? (
                <video
                  key={file.id}
                  src={videoUrl(file.driveFileId)}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={file.fileName}
                  className="max-h-64 max-w-full rounded-lg border border-border bg-black"
                />
              ) : (
                <SubmissionPhoto key={file.id} driveFileId={file.driveFileId} fileName={file.fileName} />
              )
            ))}
          </div>
        </div>
      )}

      {canSettle && (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <label className="flex max-w-md flex-col gap-1 text-sm text-foreground">
            {w.residentLabel}
            <select
              value={residentId}
              onChange={(ev) => setResidentId(ev.target.value)}
              className="w-full rounded border border-border bg-surface px-3 py-2 text-foreground"
            >
              <option value="">{w.residentPlaceholder}</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code ? `${r.name} (${r.code})` : r.name}
                </option>
              ))}
            </select>
          </label>

          {canApproveText ? (
            <>
              <label className="flex items-start gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={sharePublicly}
                  onChange={(ev) => setSharePublicly(ev.target.checked)}
                  className="mt-0.5 h-4 w-4"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">{w.publishLabel}</span>
                  <span className="text-xs text-muted">{w.publishHint}</span>
                </span>
              </label>
              {sharePublicly && (
                <div className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1 text-sm text-foreground">
                    {w.publicStoryLabel}
                    <textarea
                      value={publicStory}
                      onChange={(ev) => setPublicStory(ev.target.value)}
                      rows={4}
                      className="w-full rounded border border-border bg-surface px-3 py-2 text-foreground"
                    />
                  </label>
                  <label className="flex max-w-xs flex-col gap-1 text-sm text-foreground">
                    {w.publicFirstNameLabel}
                    <input
                      value={publicFirstName}
                      onChange={(ev) => setPublicFirstName(ev.target.value)}
                      maxLength={40}
                      className="w-full rounded border border-border bg-surface px-3 py-2 text-foreground"
                    />
                  </label>
                  {!canApprovePhotos && submission.files.length > 0 && (
                    <p role="note" className="flex items-start gap-2 rounded-lg border border-border bg-background p-3 text-xs text-muted">
                      <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      {w.photosWaitForApproval}
                    </p>
                  )}
                </div>
              )}
            </>
          ) : (
            <p role="note" className="rounded-lg border border-border bg-background p-3 text-xs text-muted">
              {w.cannotPublish}
            </p>
          )}

          {blockedByPhotos && (
            <p role="note" className="rounded-lg border border-border bg-background p-3 text-xs text-muted">
              {w.cannotFilePhotosHint}
            </p>
          )}

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={doAttach}
              disabled={!residentId || busy !== null || blockedByPhotos}
              className="inline-flex min-h-11 items-center rounded bg-primary px-4 py-2 font-medium text-white disabled:opacity-60 md:min-h-9"
            >
              {busy === "attach" ? w.attaching : w.attach}
            </button>
            <button
              type="button"
              onClick={doDecline}
              disabled={busy !== null}
              className="inline-flex min-h-11 items-center rounded border border-border px-4 py-2 font-medium text-foreground disabled:opacity-60 md:min-h-9"
            >
              {busy === "decline" ? w.declining : w.decline}
            </button>
            <span className="text-xs text-muted">{w.declineHint}</span>
          </div>
        </div>
      )}
    </li>
  );
}

/** One photo as sent. One that cannot be loaded says so in its own space and is never hidden (#advid). */
function SubmissionPhoto({ driveFileId, fileName }: { driveFileId: string; fileName: string }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="note"
        className="flex h-28 w-28 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-dashed border-border bg-background p-2 text-center text-xs text-muted"
      >
        <ImageOff className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span>{t.websiteUpdate.inbox.photoCannotShow}</span>
        <span className="w-full truncate" title={fileName}>{fileName}</span>
      </div>
    );
  }
  return (
    <img
      // The page is server-rendered, so a load can fail before React is listening and onError never fires.
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0) setFailed(true);
      }}
      src={driveImageUrl(driveFileId, 400)}
      alt={fileName}
      className="h-28 w-28 rounded-lg border border-border object-cover"
      onError={() => setFailed(true)}
    />
  );
}
