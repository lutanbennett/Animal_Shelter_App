"use client";

import { useMoveAfterSave } from "@/components/MoveAfterSave";
import { TagNoteField } from "@/components/TagNoteField";
import type { NoteTag } from "@/lib/note-tags/text";
import { ACTION_ICONS } from "@/components/hub-icons";
import { ActionButton } from "@/components/ActionButton";
import { RowActionButton } from "@/components/RowAction";
import { useState } from "react";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { MAX_UPLOAD_BYTES, MAX_VIDEO_BYTES, VIDEO_MIME_TYPES } from "@/lib/uploads/limits";
import { uploadResidentVideo } from "@/lib/uploads/resumable-video";
import { uploadResidentPhoto } from "@/components/PhotoUploader";
import { ADOPTION_UPDATE_CHANNELS } from "@/lib/adoption-updates/options";
import { saveAdoptionUpdate } from "./actions";
import { useWriteCall } from "@/lib/use-write-form";
import { textareaClass } from "@/components/textareaClass";
import { DateInput } from "@/components/DateInput";
import { PhotoStorageNotice, usePhotoStorage } from "@/components/PhotoStorage";

const inputClass =
  "rounded border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/40";

export type SenderOption = { id: string; name: string };

type PhotoItem = {
  key: string;
  file: File;
  progress: number;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
  /** A video whose connection dropped and is being picked up again. */
  retrying?: boolean;
};

const isVideo = (f: File) => VIDEO_MIME_TYPES.has(f.type);
/** Over the limit for its kind (photos 15 MB, videos 500 MB), or null. */
const limitFor = (f: File) => (isVideo(f) ? MAX_VIDEO_BYTES : MAX_UPLOAD_BYTES);

function channelButtonClass(active: boolean) {
  return `flex-1 rounded px-3 py-2 text-sm font-medium transition ${
    active ? "bg-primary text-primary-foreground" : "text-muted hover:text-foreground"
  }`;
}

/**
 * Add or correct an update from an adopter. Saving writes the update first
 * (saveAdoptionUpdate), then sends each photo through the ordinary resident
 * photo route with the update's id, so every photo is tagged in the same
 * insert that records it (0097). If a photo fails, the update is already
 * saved: the form stays open on it, the failed photos can be retried, and
 * saving again corrects the same row rather than adding a second one.
 */
export function AdoptionUpdateForm({
  residentId,
  update,
  adopters,
  otherContacts,
  defaultSenderId,
  today,
  canTagNotes = false,
  canAttach = false,
  initialNoteTags = [],
}: {
  residentId: string;
  /** The update being corrected, or null to add one. */
  update: {
    id: string;
    received_on: string;
    sender_contact_id: string | null;
    channel: string;
    note: string | null;
    share_publicly: boolean;
    public_story: string | null;
    public_first_name: string | null;
  } | null;
  /** Carers of this resident's Adopt placements, newest first. */
  adopters: SenderOption[];
  /** Every other contact, for a partner or grown child who sent it instead. */
  otherContacts: SenderOption[];
  /** The latest Adopt placement's carer — preselected on a new update. */
  defaultSenderId: string | null;
  /** YYYY-MM-DD, server-computed so max matches the server's check. */
  today: string;
  /** canTagNote(perms, ["resident.adoption_news"]): the save asks resident.adoption_news. Default false. */
  canTagNotes?: boolean;
  /** What the photo and video routes ask of an adopter's file: can(perms, "resident.adoption_news"), the activity that writes the update (0311; the file waits for approval, 0309). Default false: no picker. */
  canAttach?: boolean;
  initialNoteTags?: NoteTag[];
}) {
  const storage = usePhotoStorage();
  const { t } = useI18n();
  const a = t.adoptionUpdates;
  const router = useRouter();
  const move = useMoveAfterSave();
  const sectionHref = `/residents/${residentId}/adoption-updates`;

  const [savedId, setSavedId] = useState<string | null>(update?.id ?? null);
  const [receivedOn, setReceivedOn] = useState(update?.received_on ?? "");
  const [senderId, setSenderId] = useState(
    update ? (update.sender_contact_id ?? "") : (defaultSenderId ?? ""),
  );
  const [channel, setChannel] = useState(update?.channel ?? "");
  const [note, setNote] = useState(update?.note ?? "");
  const [noteTags, setNoteTags] = useState<NoteTag[]>(initialNoteTags);
  const [sharePublicly, setSharePublicly] = useState(update?.share_publicly ?? false);
  const [publicStory, setPublicStory] = useState(update?.public_story ?? "");
  const [publicFirstName, setPublicFirstName] = useState(update?.public_first_name ?? "");
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const save = useWriteCall();

  function patchPhoto(key: string, patch: Partial<PhotoItem>) {
    setPhotos((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    // Nothing is dropped unseen: a file this form cannot take stays in the list, marked with the reason.
    const items = Array.from(list).map<PhotoItem>((file) => {
      const accepted = file.type.startsWith("image/") || isVideo(file);
      const refusal = !accepted
        ? a.form.notAccepted(file.name)
        : file.size > limitFor(file)
          ? isVideo(file)
            ? a.form.videoTooLarge
            : a.form.fileTooLarge
          : undefined;
      return {
        key: `${file.name}-${file.size}-${Math.random()}`,
        file,
        progress: 0,
        status: refusal ? "error" : "queued",
        error: refusal,
      };
    });
    setPhotos((prev) => [...prev, ...items]);
  }

  /** Sequential, like PhotoUploader: the route creates Drive folders on first use. */
  async function sendPhotos(updateId: string, items: PhotoItem[]) {
    let failed = 0;
    for (const item of items) {
      patchPhoto(item.key, { status: "uploading", progress: 0, error: undefined });
      // A video goes to Drive in chunks with the update's id; a photo through the ordinary photo route.
      const result = isVideo(item.file)
        ? await uploadResidentVideo(
            t,
            residentId,
            item.file,
            { dateTaken: receivedOn, adoptionUpdateId: updateId },
            (progress) => patchPhoto(item.key, { progress }),
            (retrying) => patchPhoto(item.key, { retrying }),
          )
        : await uploadResidentPhoto(
            t,
            residentId,
            item.file,
            { dateTaken: receivedOn, adoptionUpdateId: updateId },
            (progress) => patchPhoto(item.key, { progress }),
          );
      if (result.error) {
        failed += 1;
        patchPhoto(item.key, { status: "error", error: result.error });
      } else {
        patchPhoto(item.key, { status: "done", progress: 100 });
      }
    }
    return failed;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!channel) {
      setError(a.errors.channelRequired);
      return;
    }
    if (sharePublicly && !publicStory.trim() && photos.length === 0 && !update) {
      setError(a.errors.storyRequired);
      return;
    }
    setPending(true);
    try {
      const result = await save((id) =>
        saveAdoptionUpdate(
          residentId,
          savedId,
          {
            receivedOn,
            senderContactId: senderId || null,
            channel,
            note: note || null,
            noteTags: canTagNotes ? noteTags : null,
            sharePublicly,
            publicStory: publicStory || null,
            publicFirstName: publicFirstName || null,
            withPictures: photos.length > 0,
          },
          id,
        ),
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSavedId(result.id);
      const toSend = photos.filter((p) => p.status === "queued" || p.status === "error");
      // Refused at pick time (too big, wrong kind): counted as failed, never sent.
      const sendable = (p: PhotoItem) => (p.file.type.startsWith("image/") || isVideo(p.file)) && p.file.size <= limitFor(p.file);
      const oversized = toSend.filter((p) => !sendable(p));
      const failed =
        (await sendPhotos(
          result.id,
          toSend.filter(sendable),
        )) + oversized.length;
      if (failed > 0) {
        setError(a.form.photosFailed(failed));
        router.refresh();
        return;
      }
      move.push(sectionHref);
    } catch (err) {
      // The call itself failed (offline); the action returns its own refusals.
      console.error("Saving adoption update failed:", err);
      setError(a.errors.saveFailed);
    } finally {
      setPending(false);
    }
  }

  const senderKnown =
    !senderId ||
    adopters.some((c) => c.id === senderId) ||
    otherContacts.some((c) => c.id === senderId);

  return (
    <form onSubmit={handleSubmit} className="flex max-w-2xl flex-col gap-6">
      {savedId && !update && !pending && (
        <p className="rounded-lg border border-border bg-surface p-3 text-sm text-muted">
          {a.form.savedRetryHint}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="receivedOn" className="text-sm font-medium text-muted">
            {a.form.receivedOn} <span className="text-danger">*</span>
          </label>
          <DateInput
            id="receivedOn"
            required
            max={today}
            value={receivedOn}
            onChange={(e) => setReceivedOn(e.target.value)}
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="senderId" className="text-sm font-medium text-muted">
            {a.form.sender}
          </label>
          <select
            id="senderId"
            value={senderId}
            onChange={(e) => setSenderId(e.target.value)}
            className={inputClass}
          >
            <option value="">{a.form.noSender}</option>
            {adopters.length > 0 && (
              <optgroup label={a.form.adoptersGroup}>
                {adopters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            )}
            {otherContacts.length > 0 && (
              <optgroup label={a.form.otherContactsGroup}>
                {otherContacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            )}
            {!senderKnown && <option value={senderId}>{a.form.archivedSender}</option>}
          </select>
          <p className="text-xs text-muted">{a.form.senderHint}</p>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-muted">
          {a.form.channel} <span className="text-danger">*</span>
        </legend>
        <div
          role="radiogroup"
          aria-label={a.form.channel}
          className="flex gap-1 rounded-lg border border-border bg-surface p-1"
        >
          {ADOPTION_UPDATE_CHANNELS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={channel === c}
              onClick={() => setChannel(c)}
              className={channelButtonClass(channel === c)}
            >
              {a.channels[c]}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor="note" className="text-sm font-medium text-muted">
          {a.form.note}{" "}
          <span className="rounded-full bg-surface-hover px-2 py-0.5 text-xs font-semibold text-foreground">
            {a.form.internalOnlyBadge}
          </span>
        </label>
        <TagNoteField
          id="note"
          name="note"
          rows={4}
          defaultValue={update?.note ?? ""}
          onTextChange={setNote}
          onTagsChange={setNoteTags}
          placeholder={a.form.notePlaceholder}
          className={textareaClass}
          canTag={canTagNotes}
          initialTags={initialNoteTags}
          selfId={residentId}
        />
      </div>

      {canAttach && (
      <div className="flex flex-col gap-2">
        <label htmlFor="photos" className="text-sm font-medium text-muted">
          {update ? a.form.addMorePhotos : a.form.photos}
        </label>
        <PhotoStorageNotice />
        <input disabled={!storage.usable}
          id="photos"
          type="file"
          accept="image/*,video/*"
          multiple
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
          className="text-sm text-foreground file:mr-3 file:rounded file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-surface-hover"
        />
        <p className="text-xs text-muted">{a.form.photosHint}</p>
        {photos.length > 0 && (
          <ul className="flex flex-col gap-2">
            {photos.map((item) => (
              <li
                key={item.key}
                className="flex items-center gap-3 rounded border border-border bg-surface px-3 py-2 text-sm"
              >
                <span className="flex-1 truncate text-foreground">{item.file.name}</span>
                {item.status === "error" ? (
                  <span className="text-xs text-danger">{item.error}</span>
                ) : item.status === "done" ? (
                  <span className="text-xs font-medium text-success">
                    {t.photos.uploader.done}
                  </span>
                ) : item.status === "uploading" ? (
                  <div className="flex items-center gap-2">
                    {item.retrying && <span className="text-xs text-muted">{t.photos.videos.retrying}</span>}
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-hover">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${item.progress}%` }}
                    />
                    </div>
                  </div>
                ) : null}
                {item.status !== "uploading" && item.status !== "done" && (
                  <RowActionButton
                    icon={ACTION_ICONS.clear}
                    label={t.common.dismiss}
                    subject={item.file.name}
                    disabled={pending}
                    onClick={() => setPhotos((prev) => prev.filter((p) => p.key !== item.key))}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      )}

      <fieldset
        className={`flex flex-col gap-3 rounded-lg border-2 p-4 ${
          sharePublicly ? "border-danger bg-danger/5" : "border-border bg-surface"
        }`}
      >
        <legend className="px-1 text-sm font-semibold text-foreground">{a.form.publish.legend}</legend>
        <p className="text-sm text-muted">{a.form.publish.intro}</p>
        <label className="flex items-start gap-3 text-sm font-medium text-foreground">
          <input
            type="checkbox"
            checked={sharePublicly}
            onChange={(e) => setSharePublicly(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0"
          />
          <span>{a.form.publish.tick}</span>
        </label>
        {sharePublicly && (
          <p role="alert" className="rounded border border-danger/40 bg-danger/10 p-3 text-sm font-medium text-danger">
            {a.form.publish.warning}
          </p>
        )}
        <div className="flex flex-col gap-1">
          <label htmlFor="publicStory" className="text-sm font-medium text-muted">
            {a.form.publish.story}{" "}
            <span className="rounded-full bg-danger/15 px-2 py-0.5 text-xs font-semibold text-danger">
              {a.form.publicBadge}
            </span>
          </label>
          <textarea
            id="publicStory"
            rows={3}
            value={publicStory}
            onChange={(e) => setPublicStory(e.target.value)}
            placeholder={a.form.publish.storyPlaceholder}
            className={textareaClass}
          />
          <p className="text-xs text-muted">{a.form.publish.storyHint}</p>
        </div>
        <div className="flex flex-col gap-1 sm:max-w-xs">
          <label htmlFor="publicFirstName" className="text-sm font-medium text-muted">
            {a.form.publish.firstName}{" "}
            <span className="rounded-full bg-danger/15 px-2 py-0.5 text-xs font-semibold text-danger">
              {a.form.publicBadge}
            </span>
          </label>
          <input
            id="publicFirstName"
            type="text"
            maxLength={40}
            value={publicFirstName}
            onChange={(e) => setPublicFirstName(e.target.value.replace(/\s/g, ""))}
            className={inputClass}
          />
          <p className="text-xs text-muted">{a.form.publish.firstNameHint}</p>
        </div>
        <p className="text-xs text-muted">{a.form.publish.photosNote}</p>
      </fieldset>

      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="flex items-center gap-3">
        <ActionButton type="submit" variant="primary" icon={ACTION_ICONS.save}
          disabled={pending}>
          {pending ? a.form.saving : update || savedId ? a.form.saveChanges : a.form.save}
        </ActionButton>
        <Link
          href={sectionHref}
          className="rounded border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-hover"
        >
          {savedId && !update ? a.form.done : t.common.cancel}
        </Link>
      </div>
    </form>
  );
}
