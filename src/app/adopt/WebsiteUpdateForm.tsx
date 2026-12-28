"use client";

import { shrinkPhoto } from "@/lib/uploads/shrink-photo";
import { useActionState, useEffect, useRef, useState } from "react";
import { PawPrint } from "lucide-react";
import { sendWebsiteUpdate, type WebsiteUpdateState } from "./update/actions";
import {
  WEBSITE_UPDATE_ABOUT_MAX_CHARS,
  WEBSITE_UPDATE_EMAIL_MAX_CHARS,
  WEBSITE_UPDATE_MAX_FILES,
  WEBSITE_UPDATE_MAX_PHOTO_BYTES,
  WEBSITE_UPDATE_MAX_VIDEO_BYTES,
  WEBSITE_UPDATE_NAME_MAX_CHARS,
  WEBSITE_UPDATE_NOTE_MAX_CHARS,
} from "@/lib/website-updates/limits";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { WRITE_REQUEST_FIELD, newWriteRequestId } from "@/lib/write-requests";
import { ADOPTER_FILE_ACCEPT, videoKind } from "@/lib/uploads/phone-video-kind";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2 text-foreground";

/**
 * The anonymous update form on the public adoption page (#adupd). No account, no sign-in: a visitor who adopted or
 * fosters an animal tells the shelter how it is getting on, and a staff member reads it, attaches it to the animal and
 * decides whether it goes on the website.
 *
 * The words go first (a Server Action), and each photo follows on its own request, because a Server Action's whole body
 * is capped at 16 MB and three phone photos do not fit in one. The form says plainly, before and after, that a person
 * reads it first and nothing appears on the website until they have agreed.
 */
export function WebsiteUpdateForm({
  aboutDefault,
  fromResidentId,
}: {
  /** Prefilled when the visitor pressed it on one animal's own page. Their words either way; they may change it. */
  aboutDefault?: string;
  /** Which page they pressed it on. A hint for whoever vets it, checked on the server and never a decision. */
  fromResidentId?: string;
}) {
  const storage = usePhotoStorage();
  // The dictionary is read here, not passed in: it carries functions, which a Server Component may not hand a Client one.
  const { t } = useI18n();
  const w = t.websiteUpdate;
  const [state, action, pending] = useActionState<WebsiteUpdateState, FormData>(sendWebsiteUpdate, null);
  const [files, setFiles] = useState<File[]>([]);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const [sendingFiles, setSendingFiles] = useState(false);
  const [filesFailed, setFilesFailed] = useState<number | null>(null);
  // A send with a picture and no words that lost every picture left an empty row: say it did not go.
  const [wordsSent, setWordsSent] = useState(true);
  const picker = useRef<HTMLInputElement>(null);
  const sentFor = useRef<string | null>(null);
  // One id for this attempt, and it becomes the submission's own id (0297's shape). Kept across a retry on purpose: a
  // second press of Send is then a key conflict rather than a second message in the queue. State with a lazy
  // initialiser rather than a ref, because it is READ during render and a ref may not be.
  const [requestId] = useState(newWriteRequestId);

  // The words are in, so a send with nothing to upload is already finished. Derived rather than stored: setting it in
  // the effect below would be a synchronous setState inside an effect, which cascades a second render for nothing.
  const sentId = state?.ok ? state.submissionId : null;
  const noWords = useRef(false);
  const nothingToUpload = !!state?.ok && (!sentId || files.length === 0);
  const done = nothingToUpload || filesFailed !== null;

  // The photos follow the words, one request each: a Server Action's whole body is capped at MAX_UPLOAD_BODY_BYTES and
  // three phone photos do not fit in one.
  useEffect(() => {
    if (!sentId || files.length === 0) return;
    if (sentFor.current === sentId) return;
    sentFor.current = sentId;
    let cancelled = false;
    (async () => {
      setSendingFiles(true);
      let failed = 0;
      for (const file of files) {
        const body = new FormData();
        body.set("submissionId", sentId);
        body.set("file", file);
        try {
          const res = await fetch("/adopt/update/photo", { method: "POST", body });
          if (!res.ok) failed += 1;
        } catch {
          failed += 1;
        }
        if (cancelled) return;
      }
      if (cancelled) return;
      setSendingFiles(false);
      setFilesFailed(failed);
      if (noWords.current && failed === files.length) setWordsSent(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [sentId, files]);

  async function pick(picked: FileList | null) {
    setFileProblem(null);
    const chosen = Array.from(picked ?? []);
    if (chosen.length === 0) return;
    const counted = files.length + chosen.length;
    if (counted > WEBSITE_UPDATE_MAX_FILES) {
      setFileProblem(w.media.tooManyFiles(WEBSITE_UPDATE_MAX_FILES));
      return;
    }
    const MB = 1048576;
    const ready: File[] = [];
    for (const picked of chosen) {
      // Before the size check: a big phone photo is shrunk, not refused.
      const f = await shrinkPhoto(picked);
      ready.push(f);
      if (!f.type.startsWith("image/")) {
        // A clip the server will not take is refused here in words, not sent up to fail. The server stays the judge.
        const kind = await videoKind(f);
        if (!kind.ok) {
          setFileProblem(w.media.videoKindNotTaken(f.name, kind.label));
          if (picker.current) picker.current.value = "";
          return;
        }
        if (f.size > WEBSITE_UPDATE_MAX_VIDEO_BYTES) {
          setFileProblem(w.media.videoTooLarge(f.name, Math.round(WEBSITE_UPDATE_MAX_VIDEO_BYTES / MB)));
          if (picker.current) picker.current.value = "";
          return;
        }
      } else if (f.size > WEBSITE_UPDATE_MAX_PHOTO_BYTES) {
        setFileProblem(w.media.photoTooLarge(f.name, Math.round(WEBSITE_UPDATE_MAX_PHOTO_BYTES / MB)));
        return;
      }
    }
    setFiles((prev) => [...prev, ...ready]);
    if (picker.current) picker.current.value = "";
  }

  if (done) {
    return (
      <div role="status" className="flex flex-col gap-2 rounded-[20px] border border-border bg-surface p-6">
        <p className="font-medium text-foreground">{!wordsSent ? w.media.nothingArrived : filesFailed ? w.media.filesFailed(filesFailed) : w.sent}</p>
        {wordsSent && <p className="text-sm text-muted">{w.sentNext}</p>}
      </div>
    );
  }

  const fix =
    state && !state.ok && "problem" in state
      ? { about: w.fixAbout, note: w.fixNote, senderName: w.fixName, senderEmail: w.fixEmail }[state.problem]
      : null;
  const tooMany = !!state && !state.ok && "tooMany" in state;
  const failed = !!state && !state.ok && "failed" in state;
  const busy = pending || sendingFiles;

  return (
    <form
      action={action}
      onSubmit={(ev) => {
        noWords.current = String(new FormData(ev.currentTarget).get("note") ?? "").trim() === "";
      }}
      className="flex flex-col gap-4"
    >
      {fix && <p role="alert" className="text-sm text-red-600">{fix}</p>}
      {tooMany && <p role="alert" className="text-sm text-red-600">{w.errors.tooMany}</p>}
      {failed && <p role="alert" className="text-sm text-red-600">{w.errors.couldNotSend}</p>}

      <label className="flex flex-col gap-1 text-sm text-foreground">
        {w.aboutLabel}
        <input name="about" required maxLength={WEBSITE_UPDATE_ABOUT_MAX_CHARS} defaultValue={aboutDefault ?? ""} placeholder={w.aboutPlaceholder} className={input} />
      </label>
      <label className="flex flex-col gap-1 text-sm text-foreground">
        {w.noteLabel}
        <textarea name="note" rows={5} maxLength={WEBSITE_UPDATE_NOTE_MAX_CHARS} placeholder={w.notePlaceholder} className={input} />
      </label>

      <div className="flex flex-col gap-2">
        <label className="flex flex-col gap-1 text-sm text-foreground">
          {w.media.label}
          <PhotoStorageNotice />
          <input disabled={!storage.usable}
            ref={picker}
            type="file"
            accept={ADOPTER_FILE_ACCEPT}
            multiple
            onChange={(ev) => pick(ev.target.files)}
            className={input}
          />
        </label>
        <p className="text-xs text-muted">{w.media.hint(WEBSITE_UPDATE_MAX_FILES, Math.round(WEBSITE_UPDATE_MAX_PHOTO_BYTES / 1048576), Math.round(WEBSITE_UPDATE_MAX_VIDEO_BYTES / 1048576))}</p>
        {fileProblem && <p role="alert" className="text-sm text-red-600">{fileProblem}</p>}
        {files.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm text-foreground">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 rounded border border-border px-3 py-2">
                <span className="truncate">{f.name}</span>
                <button
                  type="button"
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  className="min-h-9 shrink-0 text-sm font-medium text-primary hover:underline"
                >
                  {w.media.remove}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm text-foreground">
          {w.nameLabel}
          <input name="senderName" maxLength={WEBSITE_UPDATE_NAME_MAX_CHARS} className={input} />
        </label>
        <label className="flex flex-col gap-1 text-sm text-foreground">
          {w.emailLabel}
          <input name="senderEmail" type="email" maxLength={WEBSITE_UPDATE_EMAIL_MAX_CHARS} className={input} />
        </label>
      </div>
      <p className="text-xs text-muted">{w.emailHint}</p>

      <input type="hidden" name={WRITE_REQUEST_FIELD} value={requestId} />
      {files.length > 0 && <input type="hidden" name="withPhotos" value="1" />}
      {fromResidentId && <input type="hidden" name="fromResidentId" value={fromResidentId} />}
      {/* Honeypot: hidden from people and the keyboard; a bot that fills it is silently ignored. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px" }}>
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg bg-primary px-5 py-2 font-medium text-white disabled:opacity-60"
      >
        <PawPrint className="h-4 w-4" aria-hidden="true" />
        {sendingFiles ? w.media.sendingFiles : pending ? w.sending : w.send}
      </button>
    </form>
  );
}
